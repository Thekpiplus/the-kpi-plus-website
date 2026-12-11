"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setLeadArchived } from "./archive";
import { ACTIVITY_TYPES } from "./constants";
import { currentUser, logout, requireUser } from "./auth";
import { prisma } from "./db";
import { retryNotification } from "./intake";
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
  await db.lead.update({
    where: { id: leadId },
    data: {
      stageId,
      outcome: stage.isWon ? "won" : stage.isLost ? "lost" : "",
      outcomeReason: stage.isLost ? trimmedReason : "",
    },
  });
  await db.leadEvent.create({
    data: {
      leadId,
      userId: user.id,
      type: "stage_change",
      detail: stage.isLost
        ? `${lead.stage.nameTh} → ${stage.nameTh} · ${trimmedReason}`
        : `${lead.stage.nameTh} → ${stage.nameTh}`,
    },
  });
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
      decisionDate: formData.get("decisionDate") ? new Date(String(formData.get("decisionDate"))) : null,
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
  const owner = ownerId ? await prisma().user.findUnique({ where: { id: ownerId }, select: { name: true } }) : null;
  await prisma().lead.update({ where: { id: leadId }, data: { ownerId } });
  await prisma().leadEvent.create({
    data: { leadId, userId: user.id, type: "assigned", detail: owner ? `มอบหมายให้ ${owner.name}` : "เอาผู้ดูแลออก" },
  });
  revalidatePath("/dashboard/leads");
  revalidatePath(`/dashboard/leads/${leadId}`);
  revalidatePath("/dashboard/work");
  revalidatePath("/dashboard/pipeline");
}

export async function updateLead(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "");
  if (!leadId) return;
  const phone = String(formData.get("phone") ?? "").trim();
  const qualification = leadQualificationFromForm(formData);
  await prisma().lead.update({
    where: { id: leadId },
    data: {
      contactName: String(formData.get("contactName") ?? "").trim(),
      businessName: String(formData.get("businessName") ?? "").trim(),
      businessType: String(formData.get("businessType") ?? "").trim(),
      phone,
      phoneNormalized: normalizePhone(phone),
      email: String(formData.get("email") ?? "").trim().toLowerCase(),
      location: String(formData.get("location") ?? "").trim(),
      website: String(formData.get("website") ?? "").trim(),
      services: JSON.stringify(parseServicesFromForm(formData)),
      ...qualification,
      ownerId: String(formData.get("ownerId") ?? "") || null,
      estimatedValue: formData.get("estimatedValue") ? Number(formData.get("estimatedValue")) : null,
      decisionDate: formData.get("decisionDate") ? new Date(String(formData.get("decisionDate"))) : null,
      message: String(formData.get("message") ?? ""),
    },
  });
  await prisma().leadEvent.create({
    data: { leadId, userId: user.id, type: "updated", detail: "แก้ไขข้อมูลลีด" },
  });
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

export async function addNote(leadId: string, note: string) {
  const user = await requireUser();
  if (!note.trim()) return;
  await prisma().leadEvent.create({
    data: { leadId, userId: user.id, type: "note", detail: note.trim() },
  });
  revalidatePath("/dashboard/leads");
  revalidatePath(`/dashboard/leads/${leadId}`);
}

export async function addNoteFromForm(formData: FormData) {
  await addNote(String(formData.get("leadId") ?? ""), String(formData.get("note") ?? ""));
}

export async function scheduleActivity(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get("leadId") ?? "");
  const type = String(formData.get("type") ?? "task");
  const dueAt = String(formData.get("dueAt") ?? "");
  if (!leadId || !dueAt || !ACTIVITY_TYPES.includes(type as (typeof ACTIVITY_TYPES)[number])) {
    return;
  }
  const db = prisma();
  const activity = await db.activity.create({
    data: {
      leadId,
      ownerId: user.id,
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
    await db.activity.create({
      data: {
        leadId: activity.leadId,
        ownerId: user.id,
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
