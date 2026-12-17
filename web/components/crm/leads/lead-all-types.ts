export type LeadAllArchiveView = "active" | "archived" | "all";

export type LeadAllStatFilter = "all" | "overdue" | "dueToday" | "awaiting" | "new";

export type LeadAllSort = "urgent" | "value" | "updated";

export type LeadAllStageOption = {
  id: string;
  nameTh: string;
  sortOrder: number;
  isWon: boolean;
  isLost: boolean;
};

export type LeadAllOwnerOption = {
  id: string;
  name: string;
};

export type LeadAllRow = {
  id: string;
  contactName: string;
  businessName: string;
  businessType: string;
  phone: string;
  email: string;
  location: string;
  website: string;
  services: string[];
  source: string;
  sourceLabel: string;
  origin: "web" | "manual";
  stageId: string;
  stageName: string;
  stageIndex: number;
  isWon: boolean;
  isLost: boolean;
  ownerId: string | null;
  ownerName: string | null;
  estimatedValue: number | null;
  roomCount: number | null;
  roomKeys: number | null;
  priority: string;
  tags: string[];
  decisionMaker: string;
  needs: string;
  message: string;
  formName: string;
  lastContactAt: string | null;
  nextActivityAt: string | null;
  updatedAt: string;
  createdAt: string;
  archivedAt: string | null;
  noFollowUp: boolean;
  outcome: string;
  status: LeadAllStatFilter | "ok";
};

export type LeadAllPriorityFilter = "all" | "low" | "normal" | "high" | "urgent";

export const LEAD_PRIORITY_LABEL: Record<Exclude<LeadAllPriorityFilter, "all">, string> = {
  low: "ต่ำ",
  normal: "ปกติ",
  high: "สูง",
  urgent: "เร่งด่วน",
};

export function leadPriorityLabel(priority: string | null | undefined) {
  const key = (priority || "normal").toLowerCase();
  return LEAD_PRIORITY_LABEL[key as Exclude<LeadAllPriorityFilter, "all">] ?? "ปกติ";
}

export function parseLeadTags(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw || "[]") as unknown;
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function roomRollup(rows: { roomCount: number | null | undefined }[]) {
  const withRooms = rows.filter((row) => row.roomCount != null && row.roomCount > 0);
  const sum = withRooms.reduce((total, row) => total + (row.roomCount ?? 0), 0);
  const avg = withRooms.length ? Math.round(sum / withRooms.length) : 0;
  return { sum, avg, counted: withRooms.length };
}

export function formatLeadValue(value: number | null | undefined) {
  if (value == null || Number.isNaN(value) || value <= 0) return "ยังไม่ประเมิน";
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatLeadWhen(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(new Date(iso));
}

export function formatLeadDay(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(new Date(iso));
}

function bangkokCalendarDay(isoOrDate: string | Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate);
}

export function leadDateInputValue(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return bangkokCalendarDay(date);
}

export function leadTimeInputValue(iso: string | null | undefined) {
  if (!iso) return "09:00";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "09:00";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "09";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

export function bangkokDueIso(dateValue: string, timeValue = "09:00") {
  const date = dateValue.trim();
  const time = timeValue.trim() || "09:00";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return "";
  const due = new Date(`${date}T${time}:00+07:00`);
  return Number.isNaN(due.getTime()) ? "" : due.toISOString();
}

function bangkokDayDiff(fromIso: string, to = new Date()) {
  const from = Date.parse(bangkokCalendarDay(fromIso));
  const until = Date.parse(bangkokCalendarDay(to));
  return Math.round((until - from) / 86_400_000);
}

/** Due column: relative urgency first, absolute date only when not urgent. */
export function formatLeadDueLabel(
  iso: string | null | undefined,
  status: LeadAllStatFilter | "ok" = "ok",
) {
  if (!iso) {
    if (status === "awaiting" || status === "new") return "ยังไม่มีนัด";
    return "—";
  }
  if (status === "overdue") {
    const days = Math.max(1, bangkokDayDiff(iso));
    return `เกิน ${days} วัน`;
  }
  if (status === "dueToday") {
    const time = new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
    return `วันนี้ ${time}`;
  }
  return formatLeadWhen(iso);
}

export function deriveLeadStatus(input: {
  nextActivityAt: string | null;
  lastContactAt: string | null;
  stageIndex: number;
  isWon: boolean;
  isLost: boolean;
  archivedAt: string | null;
  noFollowUp: boolean;
  outcome: string;
}): LeadAllStatFilter | "ok" {
  if (input.archivedAt || input.isWon || input.isLost) return "ok";
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (input.nextActivityAt) {
    const due = new Date(input.nextActivityAt).getTime();
    if (due < start.getTime()) return "overdue";
    if (due <= end.getTime()) return "dueToday";
  }

  if (input.stageIndex <= 1) return "new";

  if (!input.noFollowUp && !input.nextActivityAt && !input.outcome) return "awaiting";
  if (!input.lastContactAt && input.stageIndex <= 2) return "awaiting";

  // Stale: contacted before, but silent for 7+ days and no open next action.
  if (!input.noFollowUp && !input.nextActivityAt && input.lastContactAt) {
    const last = new Date(input.lastContactAt).getTime();
    if (Number.isFinite(last) && now.getTime() - last >= 7 * 86_400_000) return "awaiting";
  }

  return "ok";
}

export function stageToneClass(stage: { sortOrder: number; isWon: boolean; isLost: boolean }) {
  if (stage.isWon) return "tone-won";
  if (stage.isLost) return "tone-lost";
  const tones = ["tone-1", "tone-2", "tone-3", "tone-4", "tone-5", "tone-6"] as const;
  return tones[(Math.max(stage.sortOrder, 1) - 1) % tones.length];
}
