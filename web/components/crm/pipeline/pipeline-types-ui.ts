export type PipelineDeal = {
  id: string;
  contactName: string;
  businessName: string;
  source: string;
  sourceLabel: string;
  ownerId: string | null;
  ownerName: string;
  estimatedValue: number | null;
  roomCount: number | null;
  closeProbability: number | null;
  decisionDate: string | null;
  nextActivityAt: string | null;
  nextActionTitle: string | null;
  createdAt: string;
  stageEnteredAt: string | null;
  updatedAt: string;
  stageId: string;
  stageName: string;
  stageIndex: number;
  isWon: boolean;
  isLost: boolean;
  /** Stored closeProbability when set; otherwise stage heuristic */
  chance: number;
  risk: "high" | "medium" | "low";
};

export type PipelineStageOption = {
  id: string;
  nameTh: string;
  isWon: boolean;
  isLost: boolean;
  sortOrder: number;
};

export type PipelineStatFilter = "all" | "contacting" | "won" | "valued";
export type PipelineSort = "value" | "chance" | "risk";
export type PipelineBoardView = "table" | "kanban";

export const CHANCE_BY_STAGE: Record<number, number> = {
  1: 10,
  2: 20,
  3: 35,
  4: 50,
  5: 65,
  6: 80,
  7: 100,
  8: 0,
};

export function chanceForStage(stageIndex: number, isWon: boolean, isLost: boolean) {
  if (isWon) return 100;
  if (isLost) return 0;
  return CHANCE_BY_STAGE[stageIndex] ?? 25;
}

export function resolveCloseChance(input: {
  closeProbability: number | null | undefined;
  stageIndex: number;
  isWon: boolean;
  isLost: boolean;
}) {
  if (input.closeProbability != null && Number.isFinite(input.closeProbability)) {
    return Math.max(0, Math.min(100, Math.round(input.closeProbability)));
  }
  return chanceForStage(input.stageIndex, input.isWon, input.isLost);
}

export function daysBetween(fromIso: string | null | undefined, to = new Date()) {
  if (!fromIso) return null;
  const from = new Date(fromIso).getTime();
  if (!Number.isFinite(from)) return null;
  return Math.max(0, Math.floor((to.getTime() - from) / 86_400_000));
}

export function formatDaysInSystem(days: number | null) {
  if (days == null) return "—";
  if (days === 0) return "วันนี้";
  if (days === 1) return "1 วัน";
  return `${days.toLocaleString("th-TH")} วัน`;
}

export function riskForDeal(input: {
  nextActivityAt: string | null;
  isWon: boolean;
  isLost: boolean;
  stageIndex: number;
}) {
  if (input.isWon || input.isLost) return "low" as const;
  if (input.nextActivityAt) {
    const due = new Date(input.nextActivityAt).getTime();
    if (!Number.isFinite(due)) return "medium" as const;
    const now = Date.now();
    if (due < now) return "high" as const;
    if (due < now + 24 * 60 * 60 * 1000) return "medium" as const;
    return "low" as const;
  }
  // No follow-up: only late stages count as high risk
  if (input.stageIndex >= 4) return "high" as const;
  if (input.stageIndex >= 2) return "medium" as const;
  return "low" as const;
}

export function formatBaht(value: number | null | undefined) {
  if (value == null || value <= 0) return "—";
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(value);
}
