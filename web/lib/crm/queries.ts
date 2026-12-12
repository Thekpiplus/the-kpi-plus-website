import { archiveWhere, leadArchiveMap, leadArchivedAt, leadIdsByArchive, type LeadArchiveView } from "./archive";
import { prisma } from "./db";
import { roleQueryValues } from "./roles";
import type { LeadOrigin } from "./sources";

function startOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

export function formatThaiDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(date);
}

export function formatMoney(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: 0 }).format(value);
}

export async function staffDirectory() {
  return prisma().user.findMany({
    where: { role: { notIn: ["partner", "partners"] } },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}

export async function listCrmProductFeedback(take = 40) {
  const rows = await prisma().crmProductFeedback.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take,
  });
  const authorIds = [...new Set(rows.map((row) => row.authorId).filter(Boolean))];
  const authors =
    authorIds.length > 0
      ? await prisma().user.findMany({
          where: { id: { in: authorIds } },
          select: { id: true, name: true },
        })
      : [];
  const nameById = new Map(authors.map((item) => [item.id, item.name]));
  return rows.map((row) => ({
    ...row,
    authorName: nameById.get(row.authorId) || "ทีม",
  }));
}

export async function listUsers(filters: { q?: string; role?: string } = {}) {
  const q = filters.q?.trim();
  const roleValues = roleQueryValues(filters.role);
  const users = await prisma().user.findMany({
    where: {
      role: roleValues ? { in: roleValues } : undefined,
      OR: q
        ? [
            { name: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
            { username: { contains: q } },
          ]
        : undefined,
    },
    orderBy: { name: "asc" },
  });
  const lastLogin = await lastLoginAtByUsers(
    users.map((user) => ({ id: user.id, email: user.email })),
  ).catch(() => new Map<string, Date>());
  return users.map((user) => ({
    ...user,
    modules: user.modules ?? "",
    username: user.username ?? null,
    lastLoginAt: lastLogin.get(user.id) ?? null,
  }));
}

/** Latest successful login (LoginAttempt) or session create time per user. */
export async function lastLoginAtByUsers(users: Array<{ id: string; email: string }>) {
  const result = new Map<string, Date>();
  if (!users.length) return result;
  const ids = users.map((user) => user.id);
  const emails = users.map((user) => user.email.toLowerCase()).filter(Boolean);
  const emailToId = new Map(users.map((user) => [user.email.toLowerCase(), user.id]));

  const attempts = await prisma().loginAttempt.findMany({
    where: {
      success: true,
      OR: [{ userId: { in: ids } }, ...(emails.length ? [{ email: { in: emails } }] : [])],
    },
    select: { userId: true, email: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });

  for (const row of attempts) {
    const userId = row.userId || emailToId.get(row.email.toLowerCase()) || "";
    if (!userId || result.has(userId)) continue;
    result.set(userId, row.createdAt);
  }

  const missing = ids.filter((id) => !result.has(id));
  if (missing.length) {
    const sessions = await prisma().session.findMany({
      where: { userId: { in: missing } },
      select: { userId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    for (const row of sessions) {
      if (result.has(row.userId)) continue;
      result.set(row.userId, row.createdAt);
    }
  }

  return result;
}

export async function userById(id: string) {
  const user = await prisma().user.findUnique({ where: { id } });
  if (!user) return null;
  return {
    ...user,
    modules: user.modules ?? "",
    username: user.username ?? null,
  };
}

export type LoginLogRow = {
  id: string;
  phone: string;
  email: string;
  userId: string;
  userName: string;
  role: string;
  shop: string;
  ip: string;
  userAgent: string;
  success: boolean;
  reason: string;
  createdAt: Date;
};

export async function searchLoginLogs(filters: { email?: string; success?: "yes" | "no" } = {}) {
  const email = filters.email?.trim().toLowerCase() ?? "";
  const rows = await prisma().loginAttempt.findMany({
    where: {
      AND: [
        email
          ? {
              OR: [{ email: { contains: email } }, { phone: { contains: email } }],
            }
          : {},
        filters.success === "yes"
          ? { success: true }
          : filters.success === "no"
            ? { success: false }
            : {},
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const missingNameKeys = [
    ...new Set(
      rows
        .filter((row) => !row.userName?.trim())
        .flatMap((row) => [row.userId, row.email, row.phone].map((value) => value.trim()).filter(Boolean)),
    ),
  ];
  const users =
    missingNameKeys.length === 0
      ? []
      : await prisma().user.findMany({
          where: {
            OR: [
              { id: { in: missingNameKeys } },
              { email: { in: missingNameKeys } },
              { username: { in: missingNameKeys } },
            ],
          },
          select: { id: true, email: true, username: true, name: true, role: true },
        });
  const byId = new Map(users.map((user) => [user.id, user]));
  const byEmail = new Map(users.map((user) => [user.email.toLowerCase(), user]));
  const byUsername = new Map(
    users.filter((user) => user.username).map((user) => [user.username!.toLowerCase(), user]),
  );

  return rows.map((row) => {
    const emailValue = (row.email || row.phone || "").trim();
    const matched =
      (row.userId && byId.get(row.userId)) ||
      (emailValue && byEmail.get(emailValue.toLowerCase())) ||
      (emailValue && byUsername.get(emailValue.toLowerCase())) ||
      null;
    return {
      id: row.id,
      phone: row.phone,
      email: emailValue,
      userId: row.userId || matched?.id || "",
      userName: row.userName?.trim() || matched?.name?.trim() || "",
      role: row.role || matched?.role || "",
      shop: row.shop || "—",
      ip: row.ip,
      userAgent: row.userAgent ?? "",
      success: row.success,
      reason: row.reason,
      createdAt: row.createdAt,
    };
  });
}

export async function userCounts() {
  const db = prisma();
  const [total, staff, partners, locked] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { role: { notIn: ["partner", "partners"] } } }),
    db.user.count({ where: { role: { in: ["partner", "partners"] } } }),
    db.user.count({ where: { lockedUntil: { gt: new Date() } } }),
  ]);
  return { total, staff, partners, locked };
}

export async function todayLists() {
  const db = prisma();
  const now = new Date();
  const start = startOfDay(now);
  const end = endOfDay(now);
  // Filter by archivedAt directly — avoid SELECT id FROM Lead then IN (...).
  const activeLead = { archivedAt: null };
  const leadInclude = {
    lead: {
      select: {
        id: true,
        contactName: true,
        businessName: true,
        formName: true,
        source: true,
        lastContactAt: true,
        createdAt: true,
        stage: { select: { id: true, nameTh: true, sortOrder: true } },
      },
    },
  } as const;

  const weekEnd = new Date(end);
  weekEnd.setDate(weekEnd.getDate() + 7);

  // Cap each list — unbounded Activity scans were stalling /dashboard/work under load.
  const [overdue, dueToday, upcoming, firstResponse, newLeads, noNext] = await Promise.all([
    db.activity.findMany({
      where: { status: "open", dueAt: { lt: start }, lead: activeLead },
      include: leadInclude,
      orderBy: { dueAt: "asc" },
      take: 60,
    }),
    db.activity.findMany({
      where: { status: "open", dueAt: { gte: start, lte: end }, lead: activeLead },
      include: leadInclude,
      orderBy: { dueAt: "asc" },
      take: 60,
    }),
    db.activity.findMany({
      where: { status: "open", dueAt: { gt: end, lte: weekEnd }, lead: activeLead },
      include: leadInclude,
      orderBy: { dueAt: "asc" },
      take: 60,
    }),
    db.activity.findMany({
      where: { status: "open", firstResponse: true, lead: activeLead },
      include: leadInclude,
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    db.lead.findMany({
      where: { stage: { sortOrder: 1 }, ...activeLead },
      select: {
        id: true,
        contactName: true,
        businessName: true,
        formName: true,
        source: true,
        lastContactAt: true,
        createdAt: true,
        ownerId: true,
        stage: { select: { id: true, nameTh: true, sortOrder: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 24,
    }),
    db.lead.findMany({
      where: {
        ...activeLead,
        nextActivityAt: null,
        noFollowUp: false,
        outcome: "",
        stage: { isWon: false, isLost: false },
      },
      select: {
        id: true,
        contactName: true,
        businessName: true,
        formName: true,
        source: true,
        lastContactAt: true,
        createdAt: true,
        ownerId: true,
        stage: { select: { id: true, nameTh: true, sortOrder: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 40,
    }),
  ]);

  return {
    overdue,
    dueToday,
    upcoming,
    firstResponse,
    noNext,
    newLeads,
  };
}

export type LeadSearchFilters = {
  q?: string;
  origin?: LeadOrigin;
  stageId?: string;
  ownerId?: string;
  archive?: LeadArchiveView;
  priority?: string;
  tag?: string;
  source?: string;
  service?: string;
  createdFrom?: string;
  createdTo?: string;
  minValue?: string;
  maxValue?: string;
  minKeys?: string;
  maxKeys?: string;
  followUp?: string;
  /** Prisma where fragment from leadsAccessScope */
  accessWhere?: object;
};

function parseOptionalNumber(raw: string | undefined) {
  if (raw == null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function parseOptionalDay(raw: string | undefined, end = false) {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const [y, m, d] = raw.split("-").map(Number);
  return end
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
}

export async function searchLeads(filters: LeadSearchFilters = {}) {
  const q = filters.q?.trim();
  const priority = filters.priority?.trim().toLowerCase();
  const tag = filters.tag?.trim();
  const service = filters.service?.trim();
  const source = filters.source?.trim();
  const followUp = filters.followUp?.trim().toLowerCase();
  const minValue = parseOptionalNumber(filters.minValue);
  const maxValue = parseOptionalNumber(filters.maxValue);
  const minKeys = parseOptionalNumber(filters.minKeys);
  const maxKeys = parseOptionalNumber(filters.maxKeys);
  const createdFrom = parseOptionalDay(filters.createdFrom);
  const createdTo = parseOptionalDay(filters.createdTo, true);
  const ids = await leadIdsByArchive(filters.archive ?? "active");
  const now = new Date();
  const start = startOfDay(now);
  const end = endOfDay(now);
  const staleBefore = new Date(now);
  staleBefore.setDate(staleBefore.getDate() - 7);

  const followUpWhere =
    followUp === "overdue"
      ? { nextActivityAt: { lt: start }, noFollowUp: false, outcome: "" }
      : followUp === "duetoday" || followUp === "due_today"
        ? { nextActivityAt: { gte: start, lte: end }, noFollowUp: false }
        : followUp === "awaiting"
          ? { nextActivityAt: { gt: end }, noFollowUp: false }
          : followUp === "none" || followUp === "no_next"
            ? { nextActivityAt: null, noFollowUp: false, outcome: "" }
            : followUp === "nofollowup" || followUp === "no_follow_up"
              ? { noFollowUp: true }
              : followUp === "stale"
                ? {
                    OR: [{ lastContactAt: { lt: staleBefore } }, { lastContactAt: null, updatedAt: { lt: staleBefore } }],
                    outcome: "",
                    noFollowUp: false,
                  }
                : {};

  const valueWhere =
    minValue != null || maxValue != null
      ? {
          estimatedValue: {
            ...(minValue != null ? { gte: minValue } : {}),
            ...(maxValue != null ? { lte: maxValue } : {}),
          },
        }
      : {};
  const keysWhere =
    minKeys != null || maxKeys != null
      ? {
          roomKeys: {
            ...(minKeys != null ? { gte: Math.round(minKeys) } : {}),
            ...(maxKeys != null ? { lte: Math.round(maxKeys) } : {}),
          },
        }
      : {};
  const createdWhere =
    createdFrom || createdTo
      ? {
          createdAt: {
            ...(createdFrom ? { gte: createdFrom } : {}),
            ...(createdTo ? { lte: createdTo } : {}),
          },
        }
      : {};

  const leads = await prisma().lead.findMany({
    where: {
      ...archiveWhere(ids),
      ...(filters.accessWhere ?? {}),
      source: source
        ? source
        : filters.origin === "web"
          ? "website_form"
          : filters.origin === "manual"
            ? { not: "website_form" }
            : undefined,
      stageId: filters.stageId || undefined,
      ownerId: filters.ownerId || undefined,
      priority: priority && priority !== "all" ? priority : undefined,
      tags: tag ? { contains: tag } : undefined,
      services: service ? { contains: service } : undefined,
      ...valueWhere,
      ...keysWhere,
      ...createdWhere,
      ...followUpWhere,
      OR: q
        ? [
            { contactName: { contains: q } },
            { businessName: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
            { location: { contains: q } },
            { message: { contains: q } },
            { formName: { contains: q } },
            { decisionMaker: { contains: q } },
            { needs: { contains: q } },
            { tags: { contains: q } },
            { services: { contains: q } },
          ]
        : undefined,
    },
    include: { stage: true },
    orderBy: { updatedAt: "desc" },
  });
  const archived = await leadArchiveMap(leads.map((lead) => lead.id));
  return leads.map((lead) => ({ ...lead, archivedAt: archived.get(lead.id) ?? null }));
}

export async function allLeads(origin?: LeadOrigin) {
  return searchLeads({ origin });
}

export async function listLeadFilterPresets(userId: string, scope: "leads" | "reports" = "leads") {
  try {
    const { crmExt } = await import("./prisma-ext");
    const rows = await crmExt().crmLeadFilterPreset.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 40,
    });
    return rows.filter((row) => {
      const isReports = row.query.includes("_scope=reports");
      return scope === "reports" ? isReports : !isReports;
    }).slice(0, 30);
  } catch {
    return [];
  }
}

export async function listNoteTemplates() {
  try {
    const { crmExt } = await import("./prisma-ext");
    return await crmExt().crmNoteTemplate.findMany({
      orderBy: { updatedAt: "desc" },
      take: 40,
    });
  } catch {
    return [];
  }
}

export async function listReminderRules() {
  try {
    const { crmExt } = await import("./prisma-ext");
    return await crmExt().crmReminderRule.findMany({ orderBy: { updatedAt: "desc" } });
  } catch {
    return [];
  }
}

export async function leadOriginCounts() {
  const db = prisma();
  const active = archiveWhere(await leadIdsByArchive("active"));
  const [web, manual] = await Promise.all([
    db.lead.count({ where: { source: "website_form", ...active } }),
    db.lead.count({ where: { source: { not: "website_form" }, ...active } }),
  ]);
  return { web, manual, total: web + manual };
}

/** Lightweight source histogram for sales channel bars (avoids loading full pipeline). */
export async function leadSourceCounts(take = 6) {
  const db = prisma();
  const rows = await db.lead.groupBy({
    by: ["source"],
    where: { archivedAt: null },
    _count: { _all: true },
    orderBy: { _count: { source: "desc" } },
  });
  return rows.slice(0, take).map((row) => ({
    source: row.source,
    count: row._count._all,
  }));
}

export async function leadById(id: string) {
  const db = prisma();
  try {
  const lead = await db.lead.findUnique({
      where: { id },
      include: {
        stage: true,
        partner: true,
        payments: { orderBy: { createdAt: "desc" } },
        commissions: { include: { partner: true }, orderBy: { createdAt: "desc" } },
        activities: { orderBy: { dueAt: "desc" } },
        events: { orderBy: { createdAt: "desc" } },
        notifications: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!lead) return null;
    return { ...lead, archivedAt: await leadArchivedAt(id) };
  } catch {
    const lead = await db.lead.findUnique({
      where: { id },
      include: {
        stage: true,
        activities: { orderBy: { dueAt: "desc" } },
        events: { orderBy: { createdAt: "desc" } },
        notifications: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!lead) return null;
    return { ...lead, archivedAt: await leadArchivedAt(id) };
  }
}

export async function openActivities() {
  const active = archiveWhere(await leadIdsByArchive("active"));
  return prisma().activity.findMany({
    where: { status: "open", lead: active },
    include: {
      lead: {
        include: { stage: true },
      },
    },
    orderBy: { dueAt: "asc" },
    take: 200,
  });
}

export async function recentCompletedActivities(take = 40) {
  const active = archiveWhere(await leadIdsByArchive("active"));
  const since = new Date();
  since.setDate(since.getDate() - 14);
  return prisma().activity.findMany({
    where: {
      status: "done",
      completedAt: { gte: since },
      lead: active,
    },
    include: {
      lead: {
        include: { stage: true },
      },
    },
    orderBy: { completedAt: "desc" },
    take,
  });
}

/** Open overdue + due-today activities for one staff owner (in-app alerts). */
export async function ownerDueActivities(ownerId: string) {
  const db = prisma();
  const now = new Date();
  const start = startOfDay(now);
  const end = endOfDay(now);
  const activeLead = { archivedAt: null };
  const [overdue, dueToday] = await Promise.all([
    db.activity.findMany({
      where: {
        status: "open",
        ownerId,
        dueAt: { lt: start },
        lead: activeLead,
      },
      include: {
        lead: { select: { id: true, contactName: true, businessName: true } },
      },
      orderBy: { dueAt: "asc" },
      take: 20,
    }),
    db.activity.findMany({
      where: {
        status: "open",
        ownerId,
        dueAt: { gte: start, lte: end },
        lead: activeLead,
      },
      include: {
        lead: { select: { id: true, contactName: true, businessName: true } },
      },
      orderBy: { dueAt: "asc" },
      take: 20,
    }),
  ]);
  return { overdue, dueToday };
}

export async function failedNotifications() {
  return prisma().notification.findMany({
    where: { status: { in: ["failed", "queued"] } },
    include: { lead: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
}

/** Recent lead timeline events for dashboard activity (real rows, not overview summaries). */
export async function recentLeadEvents(take = 4) {
  return prisma().leadEvent.findMany({
    take,
    orderBy: { createdAt: "desc" },
    include: {
      lead: { select: { id: true, businessName: true, contactName: true } },
    },
  });
}

export function formatRelativeThai(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  const diffMs = Date.now() - date.getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return "เมื่อสักครู่";
  if (mins < 60) return `${mins} นาทีที่แล้ว`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} ชม.ที่แล้ว`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} วันที่แล้ว`;
  return formatThaiDateTime(date);
}

export async function pipelineData() {
  const db = prisma();
  const active = archiveWhere(await leadIdsByArchive("active"));
  const stages = await db.stage.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      leads: {
        where: active,
        include: { activities: { where: { status: "open" }, orderBy: { dueAt: "asc" }, take: 1 } },
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  const ownerIds = [
    ...new Set(
      stages
        .flatMap((stage) => stage.leads.map((lead) => lead.ownerId))
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const owners =
    ownerIds.length > 0
      ? await db.user.findMany({
          where: { id: { in: ownerIds } },
          select: { id: true, name: true },
        })
      : [];
  const ownerNameById = new Map(owners.map((owner) => [owner.id, owner.name]));

  return stages.map((stage) => ({
    ...stage,
    leads: stage.leads.map((lead) => ({
      ...lead,
      ownerName: lead.ownerId ? ownerNameById.get(lead.ownerId) ?? "" : "",
    })),
  }));
}
