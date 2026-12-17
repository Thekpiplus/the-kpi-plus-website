"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setLeadArchived } from "./archive";
import { ACTIVITY_TYPES } from "./constants";
import { currentUser, logout, requireUser } from "./auth";
import { prisma } from "./db";
import { retryNotification } from "./intake";
import { leadsAccessScope } from "./leads-access";
import { crmExt } from "./prisma-ext";
import { normalizePhone } from "./security";

function parseServicesFromForm(formData: FormData) {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const entry of formData.getAll("services")) {
    const value = String(entry ?? "").trim().replace(/\s+/g, " ");
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(value);
  }
  return next;
}

function parseTagsFromForm(formData: FormData) {
  const seen = new Set<string>();
  const next: string[] = [];
  const push = (raw: string) => {
    for (const part of raw.split(/[,，]/)) {
      const value = part.trim().replace(/\s+/g, " ");
      if (!value) continue;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      next.push(value);
    }
  };
  for (const entry of formData.getAll("tags")) push(String(entry ?? ""));
  push(String(formData.get("tagsText") ?? ""));
  return next;
}

const LEAD_PRIORITIES = new Set(["low", "normal", "high", "urgent"]);

function parseLeadPriority(formData: FormData) {
  const value = String(formData.get("priority") ?? "normal").trim().toLowerCase();
  return LEAD_PRIORITIES.has(value) ? value : "normal";
}

function parseOptionalInt(formData: FormData, key: string) {
  const raw = String(formData.get(key) ?? "").trim();
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function leadQualificationFromForm(formData: FormData) {
  return {
    tags: JSON.stringify(parseTagsFromForm(formData)),
    priority: parseLeadPriority(formData),
    roomCount: parseOptionalInt(formData, "roomCount"),
    roomKeys: parseOptionalInt(formData, "roomKeys"),
    decisionMaker: String(formData.get("decisionMaker") ?? "").trim(),
    needs: String(formData.get("needs") ?? "").trim(),
  };
}

function parseCloseProbability(formData: FormData) {
  const raw = String(formData.get("closeProbability") ?? "").trim();
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export async function moveLeadStage(leadId: string, stageId: string, reason = "") {
  const user = await requireUser();
  const db = prisma();
  const [lead, stage] = await Promise.all([
    db.lead.findUnique({ where: { id: leadId }, include: { stage: true } }),
    db.stage.findUnique({ where: { id: stageId } }),
  ]);
  if (!lead || !stage) return { ok: false as const, error: "not_found" as const };
  const trimmedReason = reason.trim();
  if (stage.isLost && !trimmedReason) {
    return { ok: false as const, error: "lost_reason_required" as const };
  }
  const stageChanged = lead.stageId !== stage.id;
  const now = new Date();
  await db.lead.update({
    where: { id: leadId },
    data: {
      stageId,
      outcome: stage.isWon ? "won" : stage.isLost ? "lost" : "",
      outcomeReason: stage.isLost ? trimmedReason : "",
      ...(stageChanged ? { stageEnteredAt: now } : {}),
      ...(stage.isWon ? { closeProbability: 100 } : {}),
      ...(stage.isLost ? { closeProbability: 0 } : {}),
    },
  });
  if (stageChanged) {
    await db.leadEvent.create({
      data: {
        leadId,
        userId: user.id,
        type: "stage_change",
        fromStageId: lead.stageId,
        toStageId: stage.id,
        detail: stage.isLost
          ? `${lead.stage.nameTh} → ${stage.nameTh} · ${trimmedReason}`
          : `${lead.stage.nameTh} → ${stage.nameTh}`,
      },
    });
  }
  if (lead.referralId) {
    try {
      await db.referral.update({
        where: { id: lead.referralId },
        data: { status: stage.isWon ? "won" : stage.isLost ? "lost" : lead.referralStatus || "accepted" },
      });
    } catch {
      // Referral tables may not be generated yet.
    }
  }
  if (stage.isWon) {
    try {
      const { refreshCommissions } = await import("@/lib/partners/actions");
      await refreshCommissions(leadId);
    } catch {
      // Commission refresh is optional if partner tables are not ready.
    }
  }
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/pipeline");
  revalidatePath(`/dashboard/leads/${leadId}`);
  return { ok: true as const };
}

export async function createManualLead(formData: FormData) {
  const user = await requireUser();
  const db = prisma();
  const contactName = String(formData.get("contactName") ?? "").trim();
  if (!contactName) {
    return { ok: false as const, error: "missing_name" };
  }
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const phoneNormalized = normalizePhone(phone);
  const businessName = String(formData.get("businessName") ?? "").trim();
  const force = formData.get("confirmDuplicate") === "1";
  const qualification = leadQualificationFromForm(formData);

  const businessNameNormalized = businessName.replace(/\s+/g, " ").trim().toLowerCase();
  const duplicateWhere = [
    email ? { email } : undefined,
    phoneNormalized ? { phoneNormalized } : undefined,
    businessNameNormalized && phoneNormalized
      ? { AND: [{ businessName: { equals: businessName } }, { phoneNormalized }] }
      : undefined,
  ].filter(Boolean) as object[];
  let duplicate =
    duplicateWhere.length > 0
      ? await db.lead.findFirst({
          where: { archivedAt: null, OR: duplicateWhere },
          orderBy: { updatedAt: "desc" },
        })
      : null;
  // Soft hotel+phone match when casing/spacing differs (MySQL equals may still miss).
  if (!duplicate && businessNameNormalized && phoneNormalized) {
    const phonePeers = await db.lead.findMany({
      where: { archivedAt: null, phoneNormalized },
      orderBy: { updatedAt: "desc" },
      take: 25,
    });
    duplicate =
      phonePeers.find(
        (item) => item.businessName.replace(/\s+/g, " ").trim().toLowerCase() === businessNameNormalized,
      ) ?? null;
  }
  if (duplicate && !force) {
    return { ok: false as const, error: "duplicate", duplicateId: duplicate.id };
  }

  const stage = await db.stage.findFirst({ where: { sortOrder: 1 } });
  if (!stage) return { ok: false as const, error: "missing_stages" };

  const services = parseServicesFromForm(formData);
  const ownerId = String(formData.get("ownerId") ?? "") || user.id;
  const now = new Date();
  const lead = await db.lead.create({
    data: {
      stageId: stage.id,
      ownerId,
      contactName,
      businessName,
      businessType: String(formData.get("businessType") ?? "").trim(),
      phone,
      phoneNormalized,
      email,
      location: String(formData.get("location") ?? "").trim(),
      website: String(formData.get("website") ?? "").trim(),
      services: JSON.stringify(services),
      ...qualification,
      source: String(formData.get("source") ?? "manual"),
      formName: "manual",
      message: String(formData.get("notes") ?? ""),
      estimatedValue: formData.get("estimatedValue") ? Number(formData.get("estimatedValue")) : null,
      closeProbability: parseCloseProbability(formData),
      decisionDate: formData.get("decisionDate") ? new Date(String(formData.get("decisionDate"))) : null,
      stageEnteredAt: now,
      partnerId: String(formData.get("partnerId") ?? "") || null,
      referredAt: formData.get("referredAt") ? new Date(String(formData.get("referredAt"))) : null,
      creditNote: String(formData.get("creditNote") ?? ""),
    },
  });
  await db.leadEvent.create({
    data: { leadId: lead.id, userId: user.id, type: "created", detail: "คีย์ลีดจากแหล่งอื่น" },
  });
  const firstNote = String(formData.get("notes") ?? "").trim();
  if (firstNote) {
    await db.leadEvent.create({
      data: { leadId: lead.id, userId: user.id, type: "note", detail: firstNote },
    });
  }
  const due = new Date();
  due.setDate(due.getDate() + 1);
  await db.activity.create({
    data: {
      leadId: lead.id,
      ownerId,
      type: "call",
      title: "ติดตามลีดใหม่",
      dueAt: due,
    },
  });
  await db.lead.update({ where: { id: lead.id }, data: { nextActivityAt: due } });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/pipeline");
  return { ok: true as const, id: lead.id };
}

export async function createLeadAndOpen(formData: FormData) {
  const result = await createManualLead(formData);
  if (result.ok && result.id) redirect(`/dashboard/leads/${result.id}`);
  if (result.error === "duplicate" && result.duplicateId) {
    redirect(`/dashboard/leads?newLead=1&duplicate=${result.duplicateId}`);
  }
  redirect("/dashboard/leads?newLead=1&error=1");
}

export async function assignLeadOwner(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "");
  const ownerId = String(formData.get("ownerId") ?? "") || null;
  if (!leadId) return;
  const db = prisma();
  const existing = await db.lead.findUnique({
    where: { id: leadId },
    select: { ownerId: true, contactName: true, businessName: true },
  });
  if (!existing) return;
  const owner = ownerId
    ? await db.user.findUnique({ where: { id: ownerId }, select: { id: true, name: true, email: true } })
    : null;
  await db.lead.update({ where: { id: leadId }, data: { ownerId } });
  await db.leadEvent.create({
    data: {
      leadId,
      userId: user.id,
      type: "assigned",
      detail: owner
        ? `มอบหมายให้ ${owner.name}${existing.ownerId && existing.ownerId !== owner.id ? ` (จากเจ้าของเดิม)` : ""}`
        : "เอาผู้ดูแลออก",
    },
  });

  // Notify new owner on reassignment / first assignment (not when clearing).
  if (owner && owner.id !== user.id && owner.id !== existing.ownerId) {
    const due = new Date();
    due.setDate(due.getDate() + 1);
    const title = `รับมอบลีด: ${existing.contactName || existing.businessName || leadId}`;
    await db.activity.create({
      data: {
        leadId,
        ownerId: owner.id,
        type: "task",
        title,
        dueAt: due,
        notes: `มอบหมายโดย ${user.name}`,
      },
    });
    if (owner.email) {
      try {
        const { sendMail } = await import("./mail");
        await sendMail({
          to: owner.email,
          subject: `[KPI Plus] ${title}`,
          text: `${user.name} มอบหมายลีดให้คุณ\n\n${existing.contactName} · ${existing.businessName}\nเปิดดู: /dashboard/leads/${leadId}`,
        });
      } catch {
        // SMTP may be unset in local/dev — task above still notifies in-app.
      }
    }
  }

  revalidatePath("/dashboard/leads");
  revalidatePath(`/dashboard/leads/${leadId}`);
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/activities");
}

export async function updateLead(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "");
  if (!leadId) return;
  const db = prisma();
  const before = await db.lead.findUnique({ where: { id: leadId } });
  if (!before) return;
  const phone = String(formData.get("phone") ?? "").trim();
  const qualification = leadQualificationFromForm(formData);
  const nextOwnerId = String(formData.get("ownerId") ?? "") || null;
  const nextValue = formData.get("estimatedValue") ? Number(formData.get("estimatedValue")) : null;
  const nextChance = parseCloseProbability(formData);
  const nextContact = String(formData.get("contactName") ?? "").trim();
  const nextBusiness = String(formData.get("businessName") ?? "").trim();
  await db.lead.update({
    where: { id: leadId },
    data: {
      contactName: nextContact,
      businessName: nextBusiness,
      businessType: String(formData.get("businessType") ?? "").trim(),
      phone,
      phoneNormalized: normalizePhone(phone),
      email: String(formData.get("email") ?? "").trim().toLowerCase(),
      location: String(formData.get("location") ?? "").trim(),
      website: String(formData.get("website") ?? "").trim(),
      services: JSON.stringify(parseServicesFromForm(formData)),
      ...qualification,
      ownerId: nextOwnerId,
      estimatedValue: nextValue,
      closeProbability: nextChance,
      decisionDate: formData.get("decisionDate") ? new Date(String(formData.get("decisionDate"))) : null,
      message: String(formData.get("message") ?? ""),
    },
  });
  const changes: string[] = [];
  if (before.contactName !== nextContact) changes.push("ชื่อผู้ติดต่อ");
  if (before.businessName !== nextBusiness) changes.push("กิจการ");
  if ((before.ownerId || null) !== nextOwnerId) changes.push("ผู้ดูแล");
  if ((before.estimatedValue ?? null) !== nextValue) changes.push("มูลค่า");
  if ((before.closeProbability ?? null) !== nextChance) changes.push("โอกาสปิด");
  await db.leadEvent.create({
    data: {
      leadId,
      userId: user.id,
      type: "updated",
      detail: changes.length ? `แก้ไข: ${changes.join(", ")}` : "แก้ไขข้อมูลลีด",
    },
  });
  if ((before.ownerId || null) !== nextOwnerId && nextOwnerId) {
    const fd = new FormData();
    fd.set("leadId", leadId);
    fd.set("ownerId", nextOwnerId);
    // Avoid double-update: only notify path — already updated owner above.
    const owner = await db.user.findUnique({
      where: { id: nextOwnerId },
      select: { id: true, name: true, email: true },
    });
    if (owner && owner.id !== user.id) {
      const due = new Date();
      due.setDate(due.getDate() + 1);
      await db.activity.create({
        data: {
          leadId,
          ownerId: owner.id,
          type: "task",
          title: `รับมอบลีด: ${nextContact || nextBusiness || leadId}`,
          dueAt: due,
          notes: `มอบหมายโดย ${user.name} (ผ่านแก้ไขลีด)`,
        },
      });
      if (owner.email) {
        try {
          const { sendMail } = await import("./mail");
          await sendMail({
            to: owner.email,
            subject: `[KPI Plus] รับมอบลีด: ${nextContact || nextBusiness || leadId}`,
            text: `${user.name} มอบหมายลีดให้คุณ\nเปิดดู: /dashboard/leads/${leadId}`,
          });
        } catch {
          // ignore mail failures
        }
      }
    }
  }
  revalidatePath("/dashboard/leads");
  revalidatePath(`/dashboard/leads/${leadId}`);
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/work");
}

export async function changeLeadStage(formData: FormData) {
  const leadId = String(formData.get("leadId") ?? "");
  const stageId = String(formData.get("stageId") ?? "");
  const reason = String(formData.get("outcomeReason") ?? "");
  return moveLeadStage(leadId, stageId, reason);
}

/** Native <form action> must return void — use this instead of changeLeadStage. */
export async function changeLeadStageFormAction(formData: FormData): Promise<void> {
  await changeLeadStage(formData);
}

export async function setLeadArchiveState(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "");
  const archived = String(formData.get("archived") ?? "") === "1";
  if (!leadId) return;
  await setLeadArchived(leadId, archived);
  await prisma().leadEvent.create({
    data: {
      leadId,
      userId: user.id,
      type: archived ? "archived" : "restored",
      detail: archived ? "เก็บลีดออกจากรายการหลัก" : "นำลีดกลับมาใช้",
    },
  });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/activities");
  revalidatePath(`/dashboard/leads/${leadId}`);
  redirect(archived ? "/dashboard/leads" : `/dashboard/leads/${leadId}`);
}

/** Archive lead from a list/table row and return to a CRM path. */
export async function archiveLeadFromList(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "");
  const returnToRaw = String(formData.get("returnTo") ?? "/dashboard/leads");
  const returnTo = returnToRaw.startsWith("/dashboard/") ? returnToRaw : "/dashboard/leads";
  if (!leadId) return;
  await setLeadArchived(leadId, true);
  await prisma().leadEvent.create({
    data: {
      leadId,
      userId: user.id,
      type: "archived",
      detail: "เก็บลีดออกจากรายการหลัก",
    },
  });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/activities");
  revalidatePath(`/dashboard/leads/${leadId}`);
  redirect(returnTo);
}

/** Archive/restore without redirect — for list inline panels. */
export async function setLeadArchiveQuiet(formData: FormData): Promise<void> {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "");
  const archived = String(formData.get("archived") ?? "") === "1";
  if (!leadId) return;
  await setLeadArchived(leadId, archived);
  await prisma().leadEvent.create({
    data: {
      leadId,
      userId: user.id,
      type: archived ? "archived" : "restored",
      detail: archived ? "เก็บลีดออกจากรายการหลัก" : "นำลีดกลับมาใช้",
    },
  });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/activities");
  revalidatePath(`/dashboard/leads/${leadId}`);
}

/** @deprecated use archiveLeadFromList */
export async function archiveLeadFromPipeline(formData: FormData) {
  if (!formData.get("returnTo")) formData.set("returnTo", "/dashboard/pipeline?view=table");
  await archiveLeadFromList(formData);
}

function parseMentionedUserIds(formData: FormData) {
  const seen = new Set<string>();
  const ids: string[] = [];
  const push = (raw: string) => {
    const id = raw.trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };
  for (const entry of formData.getAll("mentionedUserIds")) push(String(entry ?? ""));
  push(String(formData.get("mentionedUserId") ?? ""));
  return ids;
}

function parseNoteVisibility(formData: FormData) {
  const value = String(formData.get("visibility") ?? "internal").trim().toLowerCase();
  return value === "client" ? "client" : "internal";
}

export async function addNote(leadId: string, note: string, options?: {
  visibility?: "internal" | "client";
  mentionedUserIds?: string[];
}) {
  const user = await requireUser();
  const detail = note.trim();
  if (!leadId || !detail) return;
  const visibility = options?.visibility === "client" ? "client" : "internal";
  const mentionedUserIds = [...new Set((options?.mentionedUserIds ?? []).filter(Boolean))];
  const db = prisma();

  if (mentionedUserIds.length) {
    const valid = await db.user.findMany({
      where: { id: { in: mentionedUserIds }, role: { notIn: ["partner", "partners"] } },
      select: { id: true, name: true },
    });
    const validIds = valid.map((item) => item.id);
    const names = valid.map((item) => item.name).filter(Boolean);
    await db.leadEvent.create({
      data: {
        leadId,
        userId: user.id,
        type: "note",
        detail: names.length ? `${detail}\n@${names.join(" @")}` : detail,
        visibility,
        mentionedUserIds: JSON.stringify(validIds),
      },
    });
    const due = new Date();
    due.setDate(due.getDate() + 1);
    for (const mentioned of valid) {
      await db.activity.create({
        data: {
          leadId,
          ownerId: mentioned.id,
          type: "task",
          title: `ตอบคอมเมนต์จาก ${user.name}`,
          dueAt: due,
          notes: detail.slice(0, 500),
        },
      });
    }
    const earliestOpen = await db.activity.findFirst({
      where: { leadId, status: "open" },
      orderBy: { dueAt: "asc" },
      select: { dueAt: true },
    });
    if (earliestOpen) {
      await db.lead.update({ where: { id: leadId }, data: { nextActivityAt: earliestOpen.dueAt } });
    }
  } else {
    await db.leadEvent.create({
      data: {
        leadId,
        userId: user.id,
        type: "note",
        detail,
        visibility,
        mentionedUserIds: "[]",
      },
    });
  }

  revalidatePath("/dashboard/leads");
  revalidatePath(`/dashboard/leads/${leadId}`);
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/activities");
  revalidatePath("/dashboard/pipeline");
}

export async function addNoteFromForm(formData: FormData) {
  await addNote(String(formData.get("leadId") ?? ""), String(formData.get("note") ?? ""), {
    visibility: parseNoteVisibility(formData),
    mentionedUserIds: parseMentionedUserIds(formData),
  });
}

const CRM_FEEDBACK_CATEGORIES = new Set([
  "bug",
  "idea",
  "ux",
  "data",
  "other",
]);

const CRM_FEEDBACK_STATUSES = new Set(["open", "in_progress", "done"]);

export async function submitCrmProductFeedback(formData: FormData): Promise<void> {
  const user = await requireUser();
  const category = String(formData.get("category") ?? "other").trim().toLowerCase();
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return;
  await prisma().crmProductFeedback.create({
    data: {
      authorId: user.id,
      category: CRM_FEEDBACK_CATEGORIES.has(category) ? category : "other",
      body,
      status: "open",
    },
  });
  revalidatePath("/dashboard/settings");
}

export async function updateCrmProductFeedbackStatus(formData: FormData): Promise<void> {
  await requireUser();
  const id = String(formData.get("feedbackId") ?? "");
  const status = String(formData.get("status") ?? "").trim().toLowerCase();
  if (!id || !CRM_FEEDBACK_STATUSES.has(status)) return;
  await prisma().crmProductFeedback.update({
    where: { id },
    data: { status },
  });
  revalidatePath("/dashboard/settings");
}

export async function scheduleActivity(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "");
  const type = String(formData.get("type") ?? "task");
  const dueAt = String(formData.get("dueAt") ?? "");
  if (!leadId || !dueAt || !ACTIVITY_TYPES.includes(type as (typeof ACTIVITY_TYPES)[number])) {
    return;
  }
  const requestedOwner = String(formData.get("ownerId") ?? "").trim();
  const db = prisma();
  let ownerId = user.id;
  if (requestedOwner) {
    const assignee = await db.user.findFirst({
      where: { id: requestedOwner, role: { notIn: ["partner", "partners"] } },
      select: { id: true },
    });
    if (assignee) ownerId = assignee.id;
  }
  const activity = await db.activity.create({
    data: {
      leadId,
      ownerId,
      type,
      title: String(formData.get("title") ?? type),
      dueAt: new Date(dueAt),
      notes: String(formData.get("notes") ?? ""),
    },
  });
  await db.lead.update({
    where: { id: leadId },
    data: { nextActivityAt: new Date(dueAt), noFollowUp: false, noFollowUpReason: "" },
  });
  await db.leadEvent.create({
    data: { leadId, userId: user.id, type: "activity_created", detail: `${type} · ${activity.title}` },
  });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/activities");
  revalidatePath(`/dashboard/leads/${leadId}`);
}

export async function setLeadNextContact(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "").trim();
  const dueAt = String(formData.get("dueAt") ?? "").trim();
  if (!leadId || !dueAt) return;
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return;

  const db = prisma();
  const lead = await db.lead.findUnique({
    where: { id: leadId },
    select: { id: true, ownerId: true, archivedAt: true },
  });
  if (!lead || lead.archivedAt) return;

  const scope = await leadsAccessScope(user);
  if (scope.mode === "owners") {
    const allowed =
      lead.ownerId == null ? scope.ownerIds.includes(null) : scope.ownerIds.includes(lead.ownerId);
    if (!allowed) return;
  }

  const open = await db.activity.findFirst({
    where: { leadId, status: "open" },
    orderBy: { dueAt: "asc" },
  });
  if (open) {
    await db.activity.update({
      where: { id: open.id },
      data: { dueAt: due },
    });
  } else {
    await db.activity.create({
      data: {
        leadId,
        ownerId: lead.ownerId || user.id,
        type: "call",
        title: "ติดตามผล",
        dueAt: due,
      },
    });
  }

  await db.lead.update({
    where: { id: leadId },
    data: { nextActivityAt: due, noFollowUp: false, noFollowUpReason: "" },
  });
  await db.leadEvent.create({
    data: {
      leadId,
      userId: user.id,
      type: open ? "activity_rescheduled" : "activity_created",
      detail: `นัดติดต่อถัดไป · ${due.toISOString()}`,
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/activities");
  revalidatePath("/dashboard/pipeline");
  revalidatePath(`/dashboard/leads/${leadId}`);
}

export async function completeActivity(formData: FormData) {
  const user = await requireUser();
  const activityId = String(formData.get("activityId") ?? "");
  const outcome = String(formData.get("outcome") ?? "").trim();
  const nextDue = String(formData.get("nextDueAt") ?? "");
  const nextType = String(formData.get("nextType") ?? "call");
  const noFollowUp = formData.get("noFollowUp") === "1";
  const noFollowUpReason = String(formData.get("noFollowUpReason") ?? "").trim();
  const db = prisma();
  const activity = await db.activity.findUnique({ where: { id: activityId } });
  if (!activity) return;

  await db.activity.update({
    where: { id: activityId },
    data: { status: "done", outcome, completedAt: new Date() },
  });
  await db.lead.update({
    where: { id: activity.leadId },
    data: { lastContactAt: new Date() },
  });
  await db.leadEvent.create({
    data: {
      leadId: activity.leadId,
      userId: user.id,
      type: "activity_done",
      detail: outcome || activity.title,
    },
  });

  if (noFollowUp) {
    await db.lead.update({
      where: { id: activity.leadId },
      data: { nextActivityAt: null, noFollowUp: true, noFollowUpReason },
    });
  } else if (nextDue) {
    const nextOwnerRaw = String(formData.get("ownerId") ?? "").trim();
    let nextOwnerId = activity.ownerId || user.id;
    if (nextOwnerRaw) {
      const assignee = await db.user.findFirst({
        where: { id: nextOwnerRaw, role: { notIn: ["partner", "partners"] } },
        select: { id: true },
      });
      if (assignee) nextOwnerId = assignee.id;
    }
    await db.activity.create({
      data: {
        leadId: activity.leadId,
        ownerId: nextOwnerId,
        type: nextType,
        title: String(formData.get("nextTitle") ?? "Follow-up"),
        dueAt: new Date(nextDue),
      },
    });
    await db.lead.update({
      where: { id: activity.leadId },
      data: { nextActivityAt: new Date(nextDue), noFollowUp: false },
    });
  } else {
    const next = await db.activity.findFirst({
      where: { leadId: activity.leadId, status: "open" },
      orderBy: { dueAt: "asc" },
    });
    await db.lead.update({
      where: { id: activity.leadId },
      data: { nextActivityAt: next?.dueAt ?? null },
    });
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/activities");
  revalidatePath(`/dashboard/leads/${activity.leadId}`);
}

export async function retryFailedNotification(id: string) {
  await requireUser();
  await retryNotification(id);
  revalidatePath("/dashboard/settings");
}

export async function renameStage(id: string, nameTh: string, name: string) {
  await requireUser();
  await prisma().stage.update({ where: { id }, data: { nameTh, name } });
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/leads");
}

export async function createStage(formData: FormData): Promise<void> {
  await requireUser();
  const nameTh = String(formData.get("nameTh") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim() || nameTh;
  if (!nameTh) return;
  const db = prisma();
  const max = await db.stage.aggregate({ _max: { sortOrder: true } });
  const sortOrder = (max._max.sortOrder ?? 0) + 1;
  const isWon = formData.get("isWon") === "1";
  const isLost = formData.get("isLost") === "1";
  await db.stage.create({
    data: {
      name,
      nameTh,
      sortOrder,
      isWon: isWon && !isLost,
      isLost: isLost && !isWon,
    },
  });
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/leads");
}

export async function updateStage(formData: FormData): Promise<void> {
  await requireUser();
  const id = String(formData.get("stageId") ?? "");
  if (!id) return;
  const nameTh = String(formData.get("nameTh") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim() || nameTh;
  if (!nameTh) return;
  const isWon = formData.get("isWon") === "1";
  const isLost = formData.get("isLost") === "1";
  await prisma().stage.update({
    where: { id },
    data: {
      name,
      nameTh,
      isWon: isWon && !isLost,
      isLost: isLost && !isWon,
    },
  });
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/leads");
}

export async function deleteStage(formData: FormData): Promise<void> {
  await requireUser();
  const id = String(formData.get("stageId") ?? "");
  if (!id) return;
  const db = prisma();
  const [leadCount, stageCount] = await Promise.all([
    db.lead.count({ where: { stageId: id } }),
    db.stage.count(),
  ]);
  if (leadCount > 0 || stageCount <= 1) return;
  await db.stage.delete({ where: { id } });
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/leads");
}

export async function moveStageOrder(formData: FormData): Promise<void> {
  await requireUser();
  const id = String(formData.get("stageId") ?? "");
  const direction = String(formData.get("direction") ?? "");
  if (!id || (direction !== "up" && direction !== "down")) return;
  const db = prisma();
  const stages = await db.stage.findMany({ orderBy: { sortOrder: "asc" } });
  const index = stages.findIndex((stage) => stage.id === id);
  if (index < 0) return;
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= stages.length) return;
  const a = stages[index];
  const b = stages[swapWith];
  await db.$transaction([
    db.stage.update({ where: { id: a.id }, data: { sortOrder: b.sortOrder } }),
    db.stage.update({ where: { id: b.id }, data: { sortOrder: a.sortOrder } }),
  ]);
  revalidatePath("/dashboard/pipeline");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/leads");
}

async function requireReportAdmin() {
  const user = await requireUser();
  const { isFullAccessRole } = await import("./roles");
  if (!isFullAccessRole(user.role)) {
    throw new Error("forbidden");
  }
  return user;
}

function parseTargetMetric(raw: string) {
  const value = raw.trim().toLowerCase();
  const allowed = new Set([
    "leads",
    "activities",
    "qualified",
    "room_keys",
    "conversions",
    "closed_revenue",
  ]);
  return allowed.has(value) ? value : null;
}

function parseDayBound(raw: string, end = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const [y, m, d] = raw.split("-").map(Number);
  return end
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
}

export async function createSalesTeam(formData: FormData): Promise<void> {
  await requireReportAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const memberIds = [...new Set(formData.getAll("memberIds").map((v) => String(v ?? "").trim()).filter(Boolean))];
  const team = await crmExt().crmSalesTeam.create({ data: { name } });
  if (memberIds.length) {
    await crmExt().crmSalesTeamMember.createMany({
      data: memberIds.map((userId) => ({ teamId: team.id, userId })),
      skipDuplicates: true,
    });
  }
  revalidatePath("/dashboard/leads/reports");
  revalidatePath("/dashboard/settings");
}

export async function updateSalesTeam(formData: FormData): Promise<void> {
  await requireReportAdmin();
  const teamId = String(formData.get("teamId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!teamId || !name) return;
  const memberIds = [...new Set(formData.getAll("memberIds").map((v) => String(v ?? "").trim()).filter(Boolean))];
  await crmExt().crmSalesTeam.update({ where: { id: teamId }, data: { name } });
  await crmExt().crmSalesTeamMember.deleteMany({ where: { teamId } });
  if (memberIds.length) {
    await crmExt().crmSalesTeamMember.createMany({
      data: memberIds.map((userId) => ({ teamId, userId })),
      skipDuplicates: true,
    });
  }
  revalidatePath("/dashboard/leads/reports");
  revalidatePath("/dashboard/settings");
}

export async function deleteSalesTeam(formData: FormData): Promise<void> {
  await requireReportAdmin();
  const teamId = String(formData.get("teamId") ?? "").trim();
  if (!teamId) return;
  await crmExt().crmSalesTeam.delete({ where: { id: teamId } });
  revalidatePath("/dashboard/leads/reports");
  revalidatePath("/dashboard/settings");
}

export async function upsertPerformanceTarget(formData: FormData): Promise<void> {
  const user = await requireReportAdmin();
  const scopeTypeRaw = String(formData.get("scopeType") ?? "org").trim().toLowerCase();
  const scopeType = scopeTypeRaw === "user" || scopeTypeRaw === "team" ? scopeTypeRaw : "org";
  const scopeId =
    scopeType === "org" ? "org" : String(formData.get("scopeId") ?? "").trim();
  const metric = parseTargetMetric(String(formData.get("metric") ?? ""));
  const periodStart = parseDayBound(String(formData.get("periodStart") ?? ""));
  const periodEnd = parseDayBound(String(formData.get("periodEnd") ?? ""), true);
  const value = Number(formData.get("value") ?? "");
  const targetId = String(formData.get("targetId") ?? "").trim();
  if (!metric || !scopeId || !periodStart || !periodEnd || !Number.isFinite(value)) return;

  const data = {
    scopeType,
    scopeId,
    metric,
    periodStart,
    periodEnd,
    value,
    updatedById: user.id,
    teamId: scopeType === "team" ? scopeId : null,
  };

  if (targetId) {
    await crmExt().crmPerformanceTarget.update({ where: { id: targetId }, data });
  } else {
    const existing = await crmExt().crmPerformanceTarget.findFirst({
      where: {
        scopeType,
        scopeId,
        metric,
        periodStart,
        periodEnd,
      },
      select: { id: true },
    });
    if (existing) {
      await crmExt().crmPerformanceTarget.update({ where: { id: existing.id }, data });
    } else {
      await crmExt().crmPerformanceTarget.create({ data });
    }
  }
  revalidatePath("/dashboard/leads/reports");
  revalidatePath("/dashboard/settings");
}

export async function deletePerformanceTarget(formData: FormData): Promise<void> {
  await requireReportAdmin();
  const targetId = String(formData.get("targetId") ?? "").trim();
  if (!targetId) return;
  await crmExt().crmPerformanceTarget.delete({ where: { id: targetId } });
  revalidatePath("/dashboard/leads/reports");
  revalidatePath("/dashboard/settings");
}

export async function saveLeadFilterPreset(formData: FormData): Promise<void> {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const query = String(formData.get("query") ?? "").trim();
  if (!name) return;
  await crmExt().crmLeadFilterPreset.create({
    data: { userId: user.id, name, query: query || "" },
  });
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/leads/reports");
}

export async function deleteLeadFilterPreset(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("presetId") ?? "").trim();
  if (!id) return;
  await crmExt().crmLeadFilterPreset.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/leads/reports");
}

export async function saveNoteTemplate(formData: FormData): Promise<void> {
  const user = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title || !body) return;
  await crmExt().crmNoteTemplate.create({
    data: { title, body, createdBy: user.id },
  });
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/settings");
}

export async function deleteNoteTemplate(formData: FormData): Promise<void> {
  await requireUser();
  const id = String(formData.get("templateId") ?? "").trim();
  if (!id) return;
  await crmExt().crmNoteTemplate.delete({ where: { id } });
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/settings");
}

export async function upsertReminderRule(formData: FormData): Promise<void> {
  await requireReportAdmin();
  const id = String(formData.get("ruleId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim() || "เตือนลีดเงียบ";
  const staleDays = Math.max(1, Math.min(90, Number(formData.get("staleDays") ?? 7) || 7));
  const enabled = formData.get("enabled") === "1";
  const notifyOwner = formData.get("notifyOwner") !== "0";
  const createTask = formData.get("createTask") !== "0";
  if (id) {
    await crmExt().crmReminderRule.update({
      where: { id },
      data: { name, staleDays, enabled, notifyOwner, createTask },
    });
  } else {
    await crmExt().crmReminderRule.create({
      data: { name, staleDays, enabled, notifyOwner, createTask },
    });
  }
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/leads");
}

/** Apply enabled stale-lead reminder rules once (manual or cron). */
export async function runStaleLeadReminders(): Promise<void> {
  await requireReportAdmin();
  const db = prisma();
  const rules = await crmExt().crmReminderRule.findMany({ where: { enabled: true } });
  for (const rule of rules) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - rule.staleDays);
    const stale = await db.lead.findMany({
      where: {
        archivedAt: null,
        outcome: "",
        noFollowUp: false,
        ownerId: { not: null },
        OR: [{ lastContactAt: { lt: cutoff } }, { lastContactAt: null, updatedAt: { lt: cutoff } }],
        stage: { isWon: false, isLost: false },
      },
      select: { id: true, ownerId: true, contactName: true, businessName: true },
      take: 80,
    });
    for (const lead of stale) {
      if (!lead.ownerId) continue;
      if (rule.createTask || rule.notifyOwner) {
        const existing = await db.activity.findFirst({
          where: {
            leadId: lead.id,
            ownerId: lead.ownerId,
            status: "open",
            title: { contains: "เตือน: ไม่มีการติดต่อ" },
          },
          select: { id: true },
        });
        if (!existing) {
          const due = new Date();
          due.setHours(due.getHours() + 4);
          await db.activity.create({
            data: {
              leadId: lead.id,
              ownerId: lead.ownerId,
              type: "task",
              title: `เตือน: ไม่มีการติดต่อ ${rule.staleDays} วัน`,
              dueAt: due,
              notes: lead.contactName || lead.businessName || lead.id,
            },
          });
        }
      }
      if (rule.notifyOwner) {
        const owner = await db.user.findUnique({
          where: { id: lead.ownerId },
          select: { email: true, name: true },
        });
        if (owner?.email) {
          try {
            const { sendMail } = await import("./mail");
            await sendMail({
              to: owner.email,
              subject: `[KPI Plus] เตือนลีดเงียบ ${rule.staleDays} วัน`,
              text: `ลีด ${lead.contactName || lead.businessName || lead.id} ไม่มีการติดต่อครบ ${rule.staleDays} วัน\nเปิดดู: /dashboard/leads/${lead.id}`,
            });
          } catch {
            // SMTP may be unset — in-app task still notifies.
          }
        }
      }
    }
    await crmExt().crmReminderRule.update({ where: { id: rule.id }, data: { lastRunAt: new Date() } });
  }
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/activities");
  revalidatePath("/dashboard/settings");
}

export async function currentSessionUser() {
  return currentUser();
}

export async function loginAction(formData: FormData) {
  const { startLogin } = await import("./auth");
  const result = await startLogin(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""));
  if (!result.ok) redirect(`/admin?error=${result.error}`);
  redirect(result.next);
}

export async function logoutAction() {
  await logout();
  redirect("/admin");
}

export async function logoutPartnerAction() {
  await logout();
  redirect("/partners/login");
}
