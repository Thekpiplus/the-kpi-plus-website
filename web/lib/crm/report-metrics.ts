import { daysBetween, resolveCloseChance } from "@/components/crm/pipeline/pipeline-types-ui";
import { ACTIVITY_LABEL, ACTIVITY_TYPES } from "./constants";
import { prisma } from "./db";
import { ensurePendingCrmSchema } from "./ensure-pending-schema";
import { sourceLabel } from "./sources";

export const REPORT_TARGET_METRICS = [
  "leads",
  "activities",
  "qualified",
  "room_keys",
  "conversions",
  "closed_revenue",
] as const;

export type ReportTargetMetric = (typeof REPORT_TARGET_METRICS)[number];

export const REPORT_TARGET_METRIC_LABEL: Record<ReportTargetMetric, string> = {
  leads: "ลีดใหม่",
  activities: "กิจกรรม",
  qualified: "โอกาสที่คัดแล้ว",
  room_keys: "จำนวนกุญแจห้อง",
  conversions: "ปิดได้ (จำนวน)",
  closed_revenue: "รายได้ที่ปิดได้",
};

export const REPORT_DEFINITIONS: { id: string; label: string; formula: string }[] = [
  {
    id: "new_leads",
    label: "ลีดใหม่",
    formula: "จำนวน Lead ที่ createdAt อยู่ในช่วงที่เลือก (ไม่นับที่ archived)",
  },
  {
    id: "pipeline_value",
    label: "มูลค่า Pipeline",
    formula: "ผลรวม estimatedValue ของดีลที่ยังเปิดอยู่ (ไม่ archived และ stage ไม่ใช่ won/lost)",
  },
  {
    id: "weighted_pipeline",
    label: "มูลค่าถ่วงน้ำหนัก",
    formula: "ผลรวม estimatedValue × (โอกาสปิด/100) โดยโอกาสปิด = closeProbability ที่บันทึกไว้ หรือค่าตามขั้นขาย",
  },
  {
    id: "room_keys",
    label: "กุญแจห้องใน Pipeline",
    formula: "ผลรวม roomKeys ของดีลที่ยังเปิดอยู่",
  },
  {
    id: "closed_revenue",
    label: "รายได้ที่ปิดได้",
    formula: "ผลรวม estimatedValue ของดีลที่ outcome = won และวันปิดอยู่ในช่วง (ใช้ LeadEvent เข้าขั้น won เป็นหลัก)",
  },
  {
    id: "forecast",
    label: "คาดการณ์ยอดขาย",
    formula: "มูลค่าถ่วงน้ำหนักของดีลเปิดที่มี decisionDate ในช่วง; ดีลไม่มี decisionDate แยกเป็น open weighted",
  },
  {
    id: "win_rate",
    label: "อัตราชนะ",
    formula: "จำนวนปิดได้ ÷ (ปิดได้ + ไม่สำเร็จ) ในช่วง",
  },
  {
    id: "lead_to_client",
    label: "ลีด→ลูกค้า",
    formula: "จำนวนที่ปิดได้จากลีดที่สร้างในช่วง ÷ ลีดใหม่ในช่วง (cohort ตามวันสร้าง)",
  },
  {
    id: "stage_conversion",
    label: "แปลงขั้นขาย",
    formula: "นับ LeadEvent type stage_change จาก fromStageId → toStageId ในช่วง",
  },
  {
    id: "lost_reasons",
    label: "เหตุผลที่ไม่สำเร็จ",
    formula: "จัดกลุ่ม outcomeReason ของดีลที่ปิดไม่สำเร็จในช่วง",
  },
  {
    id: "lead_age",
    label: "อายุลีด",
    formula: "จำนวนวันนับจาก createdAt",
  },
  {
    id: "time_in_stage",
    label: "เวลาในขั้น",
    formula: "จำนวนวันนับจาก stageEnteredAt (ถ้าไม่มีใช้ createdAt)",
  },
  {
    id: "stale",
    label: "ไม่มีการเคลื่อนไหว",
    formula: "ดีลเปิดที่ lastContactAt (หรือ updatedAt) เก่ากว่า 7 วัน",
  },
];

export type ReportRange = { from: Date; to: Date };

export type ReportBreakdownRow = {
  key: string;
  label: string;
  leads: number;
  value: number;
  weighted: number;
  roomKeys: number;
};

export type ReportActivityCell = {
  ownerId: string;
  ownerName: string;
  type: string;
  typeLabel: string;
  count: number;
};

export type ReportStageMove = {
  fromStageId: string;
  fromLabel: string;
  toStageId: string;
  toLabel: string;
  count: number;
};

export type ReportTargetRow = {
  id: string | null;
  scopeType: "user" | "team" | "org";
  scopeId: string;
  scopeLabel: string;
  metric: ReportTargetMetric;
  metricLabel: string;
  target: number | null;
  actual: number;
  periodStart: string;
  periodEnd: string;
};

export type ReportSnapshot = {
  range: { from: string; to: string };
  compareRange: { from: string; to: string } | null;
  headline: {
    newLeads: number;
    pipelineValue: number;
    weightedPipeline: number;
    roomKeys: number;
    closedRevenue: number;
    forecastDecision: number;
    forecastOpenWeighted: number;
    wonCount: number;
    lostCount: number;
    winRate: number | null;
    leadToClientRate: number | null;
    staleCount: number;
    activitiesCompleted: number;
    qualifiedCount: number;
  };
  compare: Partial<ReportSnapshot["headline"]> | null;
  byStage: ReportBreakdownRow[];
  /** New leads created in the selected range */
  bySource: ReportBreakdownRow[];
  byOwner: ReportBreakdownRow[];
  byService: ReportBreakdownRow[];
  /** Open pipeline snapshot (same population as pipelineValue KPI) */
  pipelineBySource: ReportBreakdownRow[];
  pipelineByOwner: ReportBreakdownRow[];
  pipelineByService: ReportBreakdownRow[];
  byDay: { day: string; leads: number; activities: number; closedRevenue: number }[];
  activitiesByOwnerType: ReportActivityCell[];
  stageMoves: ReportStageMove[];
  lostReasons: { reason: string; count: number; value: number }[];
  staleLeads: {
    id: string;
    contactName: string;
    businessName: string;
    ownerName: string;
    stageName: string;
    ageDays: number;
    daysInStage: number;
    daysSinceMovement: number;
  }[];
  aging: {
    id: string;
    contactName: string;
    businessName: string;
    ownerName: string;
    stageName: string;
    ageDays: number;
    daysInStage: number;
    value: number;
  }[];
  targets: ReportTargetRow[];
  definitions: typeof REPORT_DEFINITIONS;
};

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

function parseYmd(raw: string | null | undefined, fallback: Date) {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return fallback;
  const [y, m, d] = raw.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function resolveReportRange(params: {
  from?: string | null;
  to?: string | null;
  preset?: string | null;
}): ReportRange {
  const now = new Date();
  const preset = (params.preset || "").trim();
  if (preset === "today") {
    return { from: startOfDay(now), to: endOfDay(now) };
  }
  if (preset === "week") {
    const day = now.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset);
    return { from: startOfDay(monday), to: endOfDay(now) };
  }
  if (preset === "month") {
    return { from: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: endOfDay(now) };
  }
  if (preset === "last30") {
    const from = new Date(now);
    from.setDate(now.getDate() - 29);
    return { from: startOfDay(from), to: endOfDay(now) };
  }
  if (preset === "quarter") {
    const q = Math.floor(now.getMonth() / 3);
    return {
      from: startOfDay(new Date(now.getFullYear(), q * 3, 1)),
      to: endOfDay(now),
    };
  }
  if (preset === "year") {
    return { from: startOfDay(new Date(now.getFullYear(), 0, 1)), to: endOfDay(now) };
  }
  if (params.from || params.to) {
    const from = startOfDay(parseYmd(params.from, startOfDay(new Date(now.getFullYear(), now.getMonth(), 1))));
    const to = endOfDay(parseYmd(params.to, now));
    return from <= to ? { from, to } : { from: to, to: from };
  }
  // Default: this month
  return { from: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: endOfDay(now) };
}

export function previousRange(range: ReportRange): ReportRange {
  const span = range.to.getTime() - range.from.getTime();
  const to = new Date(range.from.getTime() - 1);
  const from = new Date(to.getTime() - span);
  return { from: startOfDay(from), to: endOfDay(to) };
}

function toYmd(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseServicesJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => String(item ?? "").trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function inRange(date: Date | null | undefined, range: ReportRange) {
  if (!date) return false;
  const t = date.getTime();
  return t >= range.from.getTime() && t <= range.to.getTime();
}

function bump(
  map: Map<string, ReportBreakdownRow>,
  key: string,
  label: string,
  patch: { leads?: number; value?: number; weighted?: number; roomKeys?: number },
) {
  const row = map.get(key) || { key, label, leads: 0, value: 0, weighted: 0, roomKeys: 0 };
  row.leads += patch.leads ?? 0;
  row.value += patch.value ?? 0;
  row.weighted += patch.weighted ?? 0;
  row.roomKeys += patch.roomKeys ?? 0;
  map.set(key, row);
}

function sortedBreakdown(map: Map<string, ReportBreakdownRow>) {
  return [...map.values()].sort((a, b) => b.value - a.value || b.leads - a.leads || a.label.localeCompare(b.label, "th"));
}

type StageRow = { id: string; nameTh: string; sortOrder: number; isWon: boolean; isLost: boolean };

function isActiveDeal(lead: {
  archivedAt: Date | null;
  outcome: string;
  stage: { isWon: boolean; isLost: boolean };
}) {
  return !lead.archivedAt && !lead.stage.isWon && !lead.stage.isLost && lead.outcome !== "won" && lead.outcome !== "lost";
}

function isQualified(lead: { stage: { isWon: boolean; isLost: boolean; sortOrder: number }; tags: string }) {
  if (lead.stage.isWon || lead.stage.isLost) return false;
  if (lead.stage.sortOrder >= 4) return true;
  try {
    const tags = JSON.parse(lead.tags || "[]");
    return Array.isArray(tags) && tags.length > 0;
  } catch {
    return false;
  }
}

async function computeHeadline(
  range: ReportRange,
  ownerIds: string[] | null,
  stages: StageRow[],
  staffName: Map<string, string>,
) {
  const db = prisma();
  const wonStageIds = new Set(stages.filter((s) => s.isWon).map((s) => s.id));

  const leads = await db.lead.findMany({
    where: {
      archivedAt: null,
      ...(ownerIds ? { ownerId: { in: ownerIds } } : {}),
    },
    select: {
      id: true,
      contactName: true,
      businessName: true,
      ownerId: true,
      source: true,
      services: true,
      tags: true,
      estimatedValue: true,
      closeProbability: true,
      roomKeys: true,
      decisionDate: true,
      stageEnteredAt: true,
      lastContactAt: true,
      createdAt: true,
      updatedAt: true,
      archivedAt: true,
      outcome: true,
      outcomeReason: true,
      stageId: true,
      stage: { select: { id: true, nameTh: true, sortOrder: true, isWon: true, isLost: true } },
    },
  });

  const closeEvents = await db.leadEvent.findMany({
    where: {
      type: "stage_change",
      toStageId: { in: [...wonStageIds] },
      createdAt: { gte: range.from, lte: range.to },
      ...(ownerIds
        ? {
            lead: { ownerId: { in: ownerIds } },
          }
        : {}),
    },
    select: { leadId: true, createdAt: true, toStageId: true },
    orderBy: { createdAt: "desc" },
  });

  const closeAtByLead = new Map<string, Date>();
  for (const event of closeEvents) {
    if (!closeAtByLead.has(event.leadId)) closeAtByLead.set(event.leadId, event.createdAt);
  }

  const lostCloseEvents = await db.leadEvent.findMany({
    where: {
      type: "stage_change",
      toStageId: { in: stages.filter((s) => s.isLost).map((s) => s.id) },
      createdAt: { gte: range.from, lte: range.to },
      ...(ownerIds ? { lead: { ownerId: { in: ownerIds } } } : {}),
    },
    select: { leadId: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const lostAtByLead = new Map<string, Date>();
  for (const event of lostCloseEvents) {
    if (!lostAtByLead.has(event.leadId)) lostAtByLead.set(event.leadId, event.createdAt);
  }

  const activities = await db.activity.findMany({
    where: {
      ...(ownerIds ? { ownerId: { in: ownerIds } } : {}),
      OR: [
        { completedAt: { gte: range.from, lte: range.to } },
        { createdAt: { gte: range.from, lte: range.to } },
      ],
    },
    select: {
      id: true,
      ownerId: true,
      type: true,
      status: true,
      completedAt: true,
      createdAt: true,
      dueAt: true,
    },
  });

  const stageEvents = await db.leadEvent.findMany({
    where: {
      type: "stage_change",
      createdAt: { gte: range.from, lte: range.to },
      fromStageId: { not: null },
      toStageId: { not: null },
      ...(ownerIds ? { lead: { ownerId: { in: ownerIds } } } : {}),
    },
    select: { fromStageId: true, toStageId: true },
  });

  const byStage = new Map<string, ReportBreakdownRow>();
  const bySource = new Map<string, ReportBreakdownRow>();
  const byOwner = new Map<string, ReportBreakdownRow>();
  const byService = new Map<string, ReportBreakdownRow>();
  const pipelineBySource = new Map<string, ReportBreakdownRow>();
  const pipelineByOwner = new Map<string, ReportBreakdownRow>();
  const pipelineByService = new Map<string, ReportBreakdownRow>();
  const byDay = new Map<string, { day: string; leads: number; activities: number; closedRevenue: number }>();
  const lostReasons = new Map<string, { reason: string; count: number; value: number }>();
  const ownerActivities = new Map<string, number>();
  const ownerWins = new Map<string, number>();
  const ownerClosedRevenue = new Map<string, number>();
  const ownerQualified = new Map<string, number>();

  let newLeads = 0;
  let pipelineValue = 0;
  let weightedPipeline = 0;
  let roomKeys = 0;
  let closedRevenue = 0;
  let forecastDecision = 0;
  let forecastOpenWeighted = 0;
  let wonCount = 0;
  let lostCount = 0;
  let cohortWon = 0;
  let qualifiedCount = 0;
  const staleLeads: ReportSnapshot["staleLeads"] = [];
  const aging: ReportSnapshot["aging"] = [];

  const now = new Date();

  for (const lead of leads) {
    const value = lead.estimatedValue ?? 0;
    const chance = resolveCloseChance({
      closeProbability: lead.closeProbability,
      stageIndex: lead.stage.sortOrder,
      isWon: lead.stage.isWon,
      isLost: lead.stage.isLost,
    });
    const weighted = value * (chance / 100);
    const keys = lead.roomKeys ?? 0;
    const ownerKey = lead.ownerId || "unassigned";
    const ownerName = lead.ownerId ? staffName.get(lead.ownerId) || "ไม่ระบุ" : "ยังไม่มอบหมาย";
    const active = isActiveDeal(lead);

    if (inRange(lead.createdAt, range)) {
      newLeads += 1;
      const day = toYmd(lead.createdAt);
      const dayRow = byDay.get(day) || { day, leads: 0, activities: 0, closedRevenue: 0 };
      dayRow.leads += 1;
      byDay.set(day, dayRow);

      bump(bySource, lead.source, sourceLabel(lead.source), { leads: 1, value, weighted, roomKeys: keys });
      bump(byOwner, ownerKey, ownerName, { leads: 1, value, weighted, roomKeys: keys });
      for (const service of parseServicesJson(lead.services)) {
        bump(byService, service.toLowerCase(), service, { leads: 1, value, weighted, roomKeys: keys });
      }
    }

    if (active) {
      pipelineValue += value;
      weightedPipeline += weighted;
      roomKeys += keys;
      bump(byStage, lead.stageId, lead.stage.nameTh, { leads: 1, value, weighted, roomKeys: keys });
      bump(pipelineBySource, lead.source, sourceLabel(lead.source), {
        leads: 1,
        value,
        weighted,
        roomKeys: keys,
      });
      bump(pipelineByOwner, ownerKey, ownerName, { leads: 1, value, weighted, roomKeys: keys });
      for (const service of parseServicesJson(lead.services)) {
        bump(pipelineByService, service.toLowerCase(), service, {
          leads: 1,
          value,
          weighted,
          roomKeys: keys,
        });
      }

      if (lead.decisionDate && inRange(lead.decisionDate, range)) {
        forecastDecision += weighted;
      } else {
        forecastOpenWeighted += weighted;
      }

      if (isQualified(lead)) {
        qualifiedCount += 1;
        ownerQualified.set(ownerKey, (ownerQualified.get(ownerKey) || 0) + 1);
      }

      const movementAt = lead.lastContactAt || lead.updatedAt;
      const daysSinceMovement = daysBetween(movementAt.toISOString(), now) ?? 0;
      const ageDays = daysBetween(lead.createdAt.toISOString(), now) ?? 0;
      const daysInStage =
        daysBetween((lead.stageEnteredAt || lead.createdAt).toISOString(), now) ?? 0;

      aging.push({
        id: lead.id,
        contactName: lead.contactName,
        businessName: lead.businessName,
        ownerName,
        stageName: lead.stage.nameTh,
        ageDays,
        daysInStage,
        value,
      });

      if (daysSinceMovement >= 7) {
        staleLeads.push({
          id: lead.id,
          contactName: lead.contactName,
          businessName: lead.businessName,
          ownerName,
          stageName: lead.stage.nameTh,
          ageDays,
          daysInStage,
          daysSinceMovement,
        });
      }
    }

    const wonAt = closeAtByLead.get(lead.id) || (lead.outcome === "won" ? lead.updatedAt : null);
    if (wonAt && inRange(wonAt, range)) {
      wonCount += 1;
      closedRevenue += value;
      ownerWins.set(ownerKey, (ownerWins.get(ownerKey) || 0) + 1);
      ownerClosedRevenue.set(ownerKey, (ownerClosedRevenue.get(ownerKey) || 0) + value);
      const day = toYmd(wonAt);
      const dayRow = byDay.get(day) || { day, leads: 0, activities: 0, closedRevenue: 0 };
      dayRow.closedRevenue += value;
      byDay.set(day, dayRow);
      if (inRange(lead.createdAt, range)) cohortWon += 1;
    }

    const lostAt = lostAtByLead.get(lead.id) || (lead.outcome === "lost" ? lead.updatedAt : null);
    if (lostAt && inRange(lostAt, range)) {
      lostCount += 1;
      const reason = lead.outcomeReason.trim() || "ไม่ระบุ";
      const row = lostReasons.get(reason) || { reason, count: 0, value: 0 };
      row.count += 1;
      row.value += value;
      lostReasons.set(reason, row);
    }
  }

  const activityCells = new Map<string, ReportActivityCell>();
  let activitiesCompleted = 0;
  for (const activity of activities) {
    const stamp = activity.completedAt || activity.createdAt;
    if (!inRange(stamp, range)) continue;
    if (activity.status === "done" || activity.completedAt) activitiesCompleted += 1;
    const day = toYmd(stamp);
    const dayRow = byDay.get(day) || { day, leads: 0, activities: 0, closedRevenue: 0 };
    dayRow.activities += 1;
    byDay.set(day, dayRow);

    const ownerId = activity.ownerId || "unassigned";
    const ownerName = activity.ownerId ? staffName.get(activity.ownerId) || "ไม่ระบุ" : "ยังไม่มอบหมาย";
    const type = ACTIVITY_TYPES.includes(activity.type as (typeof ACTIVITY_TYPES)[number])
      ? activity.type
      : "task";
    const key = `${ownerId}::${type}`;
    const cell = activityCells.get(key) || {
      ownerId,
      ownerName,
      type,
      typeLabel: ACTIVITY_LABEL[type as keyof typeof ACTIVITY_LABEL] || type,
      count: 0,
    };
    cell.count += 1;
    activityCells.set(key, cell);
    if (activity.status === "done" || activity.completedAt) {
      ownerActivities.set(ownerId, (ownerActivities.get(ownerId) || 0) + 1);
    }
  }

  const stageName = new Map(stages.map((s) => [s.id, s.nameTh]));
  const moveMap = new Map<string, ReportStageMove>();
  for (const event of stageEvents) {
    if (!event.fromStageId || !event.toStageId) continue;
    const key = `${event.fromStageId}::${event.toStageId}`;
    const row = moveMap.get(key) || {
      fromStageId: event.fromStageId,
      fromLabel: stageName.get(event.fromStageId) || event.fromStageId,
      toStageId: event.toStageId,
      toLabel: stageName.get(event.toStageId) || event.toStageId,
      count: 0,
    };
    row.count += 1;
    moveMap.set(key, row);
  }

  const closedTotal = wonCount + lostCount;
  const headline: ReportSnapshot["headline"] = {
    newLeads,
    pipelineValue,
    weightedPipeline,
    roomKeys,
    closedRevenue,
    forecastDecision,
    forecastOpenWeighted,
    wonCount,
    lostCount,
    winRate: closedTotal > 0 ? wonCount / closedTotal : null,
    leadToClientRate: newLeads > 0 ? cohortWon / newLeads : null,
    staleCount: staleLeads.length,
    activitiesCompleted,
    qualifiedCount,
  };

  return {
    headline,
    byStage: sortedBreakdown(byStage),
    bySource: sortedBreakdown(bySource),
    byOwner: sortedBreakdown(byOwner),
    byService: sortedBreakdown(byService),
    pipelineBySource: sortedBreakdown(pipelineBySource),
    pipelineByOwner: sortedBreakdown(pipelineByOwner),
    pipelineByService: sortedBreakdown(pipelineByService),
    byDay: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
    activitiesByOwnerType: [...activityCells.values()].sort(
      (a, b) => b.count - a.count || a.ownerName.localeCompare(b.ownerName, "th"),
    ),
    stageMoves: [...moveMap.values()].sort((a, b) => b.count - a.count),
    lostReasons: [...lostReasons.values()].sort((a, b) => b.count - a.count),
    staleLeads: staleLeads.sort((a, b) => b.daysSinceMovement - a.daysSinceMovement).slice(0, 40),
    aging: aging.sort((a, b) => b.daysInStage - a.daysInStage).slice(0, 40),
    ownerActivities,
    ownerWins,
    ownerClosedRevenue,
    ownerQualified,
  };
}

export async function listSalesTeams() {
  await ensurePendingCrmSchema().catch(() => undefined);
  try {
    const { crmExt } = await import("./prisma-ext");
    const teams = await crmExt().crmSalesTeam.findMany({
      orderBy: { name: "asc" },
      include: { members: true },
    });
    return teams.map((team) => ({
      id: team.id,
      name: team.name,
      memberIds: (team.members ?? []).map((m) => m.userId),
    }));
  } catch {
    return [];
  }
}

export async function listPerformanceTargets(range: ReportRange) {
  await ensurePendingCrmSchema().catch(() => undefined);
  try {
    const { crmExt } = await import("./prisma-ext");
    const rows = await crmExt().crmPerformanceTarget.findMany({
      where: {
        periodStart: { lte: range.to },
        periodEnd: { gte: range.from },
      },
      orderBy: [{ scopeType: "asc" }, { metric: "asc" }],
    });
    return rows.map((row) => ({
      id: String(row.id ?? ""),
      scopeType: String(row.scopeType ?? "org"),
      scopeId: String(row.scopeId ?? "org"),
      metric: String(row.metric ?? "leads"),
      periodStart: new Date(String(row.periodStart)),
      periodEnd: new Date(String(row.periodEnd)),
      value: Number(row.value ?? 0),
    }));
  } catch {
    return [];
  }
}

function sumMap(map: Map<string, number>, ids: string[]) {
  return ids.reduce((sum, id) => sum + (map.get(id) || 0), 0);
}

function actualForMetric(
  metric: ReportTargetMetric,
  headline: ReportSnapshot["headline"],
  ownerBreakdown: ReportBreakdownRow[],
  scopeType: string,
  scopeId: string,
  memberIds: string[],
  extras: {
    ownerActivities: Map<string, number>;
    ownerWins: Map<string, number>;
    ownerClosedRevenue: Map<string, number>;
    ownerQualified: Map<string, number>;
    pipelineByOwner: ReportBreakdownRow[];
  },
) {
  if (scopeType === "org") {
    switch (metric) {
      case "leads":
        return headline.newLeads;
      case "activities":
        return headline.activitiesCompleted;
      case "qualified":
        return headline.qualifiedCount;
      case "room_keys":
        return headline.roomKeys;
      case "conversions":
        return headline.wonCount;
      case "closed_revenue":
        return headline.closedRevenue;
    }
  }

  const ids = scopeType === "user" ? [scopeId] : memberIds;
  const periodRows = ownerBreakdown.filter((row) => ids.includes(row.key));
  const pipelineRows = (extras.pipelineByOwner || []).filter((row) => ids.includes(row.key));
  switch (metric) {
    case "leads":
      return periodRows.reduce((sum, row) => sum + row.leads, 0);
    case "room_keys":
      return pipelineRows.reduce((sum, row) => sum + row.roomKeys, 0);
    case "closed_revenue":
      return sumMap(extras.ownerClosedRevenue, ids);
    case "qualified":
      return sumMap(extras.ownerQualified, ids);
    case "activities":
      return sumMap(extras.ownerActivities, ids);
    case "conversions":
      return sumMap(extras.ownerWins, ids);
  }
}

export async function buildLeadReports(input: {
  from?: string | null;
  to?: string | null;
  preset?: string | null;
  compare?: string | null;
  ownerId?: string | null;
  teamId?: string | null;
}): Promise<ReportSnapshot> {
  await ensurePendingCrmSchema().catch(() => undefined);

  const range = resolveReportRange(input);
  const compareEnabled = input.compare === "prev";
  const compare = compareEnabled ? previousRange(range) : null;

  const [stages, staff, teams] = await Promise.all([
    prisma().stage.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma().user.findMany({
      where: { role: { notIn: ["partner", "partners"] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    listSalesTeams(),
  ]);

  const staffName = new Map(staff.map((u) => [u.id, u.name]));
  let ownerIds: string[] | null = null;
  if (input.ownerId) {
    ownerIds = [input.ownerId];
  } else if (input.teamId) {
    const team = teams.find((t) => t.id === input.teamId);
    ownerIds = team ? team.memberIds : [];
  }

  const stageRows: StageRow[] = stages.map((s) => ({
    id: s.id,
    nameTh: s.nameTh,
    sortOrder: s.sortOrder,
    isWon: s.isWon,
    isLost: s.isLost,
  }));

  const current = await computeHeadline(range, ownerIds, stageRows, staffName);
  const previous = compare
    ? await computeHeadline(compare, ownerIds, stageRows, staffName)
    : null;

  const targetsRaw = await listPerformanceTargets(range);
  const teamMemberMap = new Map(teams.map((t) => [t.id, t.memberIds]));
  const teamNameMap = new Map(teams.map((t) => [t.id, t.name]));

  const extras = {
    ownerActivities: current.ownerActivities,
    ownerWins: current.ownerWins,
    ownerClosedRevenue: current.ownerClosedRevenue,
    ownerQualified: current.ownerQualified,
    pipelineByOwner: current.pipelineByOwner,
  };

  const targets: ReportTargetRow[] = targetsRaw.map((target) => {
    const metric = (REPORT_TARGET_METRICS.includes(target.metric as ReportTargetMetric)
      ? target.metric
      : "leads") as ReportTargetMetric;
    const scopeType = (["user", "team", "org"].includes(target.scopeType)
      ? target.scopeType
      : "org") as ReportTargetRow["scopeType"];
    let scopeLabel = "ทั้งองค์กร";
    if (scopeType === "user") scopeLabel = staffName.get(target.scopeId) || target.scopeId;
    if (scopeType === "team") scopeLabel = teamNameMap.get(target.scopeId) || target.scopeId;
    const members = scopeType === "team" ? teamMemberMap.get(target.scopeId) || [] : [];
    return {
      id: target.id,
      scopeType,
      scopeId: target.scopeId,
      scopeLabel,
      metric,
      metricLabel: REPORT_TARGET_METRIC_LABEL[metric],
      target: target.value,
      actual: actualForMetric(
        metric,
        current.headline,
        current.byOwner,
        scopeType,
        target.scopeId,
        members,
        extras,
      ),
      periodStart: target.periodStart.toISOString(),
      periodEnd: target.periodEnd.toISOString(),
    };
  });

  // Ensure org-level metric rows appear even without saved targets (shows ไม่มีเป้า).
  for (const metric of REPORT_TARGET_METRICS) {
    if (targets.some((t) => t.scopeType === "org" && t.metric === metric)) continue;
    targets.push({
      id: null,
      scopeType: "org",
      scopeId: "org",
      scopeLabel: "ทั้งองค์กร",
      metric,
      metricLabel: REPORT_TARGET_METRIC_LABEL[metric],
      target: null,
      actual: actualForMetric(metric, current.headline, current.byOwner, "org", "org", [], extras),
      periodStart: range.from.toISOString(),
      periodEnd: range.to.toISOString(),
    });
  }

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    compareRange: compare
      ? { from: compare.from.toISOString(), to: compare.to.toISOString() }
      : null,
    headline: current.headline,
    compare: previous?.headline ?? null,
    byStage: current.byStage,
    bySource: current.bySource,
    byOwner: current.byOwner,
    byService: current.byService,
    pipelineBySource: current.pipelineBySource,
    pipelineByOwner: current.pipelineByOwner,
    pipelineByService: current.pipelineByService,
    byDay: current.byDay,
    activitiesByOwnerType: current.activitiesByOwnerType,
    stageMoves: current.stageMoves,
    lostReasons: current.lostReasons,
    staleLeads: current.staleLeads,
    aging: current.aging,
    targets,
    definitions: REPORT_DEFINITIONS,
  };
}
