import type { DashActivity, DashKpi, DashTask, DashTone } from "@/components/crm/dashboard";

const EVENT_TYPE_LABEL: Record<string, string> = {
  created: "ลีดใหม่",
  archived: "เก็บลีด",
  restored: "กู้คืนลีด",
  note: "บันทึกโน้ต",
  assigned: "มอบหมายลีด",
  updated: "อัปเดตข้อมูลลีด",
  stage_change: "เปลี่ยนขั้น",
  activity_created: "สร้างงานติดตาม",
  activity_done: "ปิดงานติดตาม",
  call: "บันทึกการโทร",
  task: "สร้างงาน",
};

const FORM_NAME_TH: Record<string, string> = {
  conversion_enquiry: "แบบฟอร์ม Conversion",
  "conversion enquiry": "แบบฟอร์ม Conversion",
  search_enquiry: "แบบฟอร์มค้นหา/สอบถาม",
  "search enquiry": "แบบฟอร์มค้นหา/สอบถาม",
  contact_enquiry: "แบบฟอร์มติดต่อ",
  "contact enquiry": "แบบฟอร์มติดต่อ",
  contact: "แบบฟอร์มติดต่อ",
  training_enquiry: "แบบฟอร์มอบรม",
  "training enquiry": "แบบฟอร์มอบรม",
  hotel_training: "แบบฟอร์มอบรมโรงแรม",
  "hotel training": "แบบฟอร์มอบรมโรงแรม",
  revenue_enquiry: "แบบฟอร์มรายได้",
  "revenue enquiry": "แบบฟอร์มรายได้",
  partner_enquiry: "แบบฟอร์มพาร์ตเนอร์",
  "partner enquiry": "แบบฟอร์มพาร์ตเนอร์",
  b2b_enquiry: "แบบฟอร์ม B2B",
  "b2b enquiry": "แบบฟอร์ม B2B",
  google_ads: "แบบฟอร์ม Google Ads",
  "google ads": "แบบฟอร์ม Google Ads",
  meta_ads: "แบบฟอร์ม Meta Ads",
  "meta ads": "แบบฟอร์ม Meta Ads",
  website_enquiry: "แบบฟอร์มเว็บไซต์",
  "website enquiry": "แบบฟอร์มเว็บไซต์",
};

type LeadListItem = {
  id: string;
  title: string;
  leadId: string;
  lead: { businessName: string | null; contactName: string | null };
};

type LeadEventItem = {
  id: string;
  type: string;
  detail: string;
  createdAt: Date;
  lead: { id: string; businessName: string | null; contactName: string | null };
};

export type DashboardCounts = {
  overdue: LeadListItem[];
  dueToday: LeadListItem[];
  firstResponseCount: number;
  webLeads: number;
  partnerApps: number;
  cmsDrafts: number;
  resEscalated: number;
  b2bDue: number;
  trainingDue: number;
  solutionsApproval: number;
  leadEvents: LeadEventItem[];
};

type ModuleSignal = {
  key: string;
  label: string;
  value: number;
  tone: DashTone;
  href: string;
  kpiNote: string;
  taskTitle: string;
  taskMeta: string;
  taskPriority: DashTask["priority"];
  activityTitle: string;
  activityTone: DashActivity["tone"];
};

function translateFormName(raw: string) {
  const key = raw.trim().toLowerCase().replaceAll(/\s+/g, " ");
  const underscored = key.replaceAll(" ", "_");
  return FORM_NAME_TH[key] || FORM_NAME_TH[underscored] || raw.replaceAll("_", " ").trim();
}

function cleanEventDetail(detail: string) {
  const text = detail.trim();
  if (!text) return "";

  const websiteMatch = text.match(/^Website form\s+(.+)$/i);
  if (websiteMatch) {
    const form = translateFormName(websiteMatch[1]);
    return form ? `แบบฟอร์มเว็บไซต์ · ${form.replace(/^แบบฟอร์ม\s*/, "")}` : "ลีดจากแบบฟอร์มเว็บไซต์";
  }

  if (text.startsWith("website_form")) return "ลีดจากแบบฟอร์มเว็บไซต์";
  return translateFormName(text.replaceAll("_", " "));
}

export function formatLeadEventTitle(event: {
  type: string;
  detail: string;
  lead: { businessName: string | null; contactName: string | null };
}) {
  const who = event.lead.businessName?.trim() || event.lead.contactName?.trim() || "ลีด";
  const detail = cleanEventDetail(event.detail || "");
  const typeLabel = EVENT_TYPE_LABEL[event.type] || "อัปเดตลีด";

  if (event.type === "archived") return `เก็บลีด · ${who}`;
  if (event.type === "restored") return `กู้คืนลีด · ${who}`;
  if (event.type === "created") return detail ? `${detail} · ${who}` : `${typeLabel} · ${who}`;
  if ((event.type === "assigned" || event.type === "stage_change") && detail) return `${detail} · ${who}`;
  if (detail && detail !== typeLabel) return `${detail} · ${who}`;
  return `${typeLabel} · ${who}`;
}

function moduleSignals(counts: DashboardCounts): ModuleSignal[] {
  const items: ModuleSignal[] = [
    {
      key: "partner-apps",
      label: "พาร์ตเนอร์รออนุมัติ",
      value: counts.partnerApps,
      tone: "brand",
      href: "/dashboard/partners/list",
      kpiNote: "ต้องตรวจก่อนเปิดใช้",
      taskTitle: `อนุมัติพาร์ตเนอร์ ${counts.partnerApps} รายการ`,
      taskMeta: "Partners",
      taskPriority: "medium",
      activityTitle: `คำขอพาร์ตเนอร์รออนุมัติ ${counts.partnerApps} รายการ`,
      activityTone: "partners",
    },
    {
      key: "cms-drafts",
      label: "ฉบับร่าง CMS",
      value: counts.cmsDrafts,
      tone: "amber",
      href: "/dashboard/cms/insights",
      kpiNote: "บทความยังไม่เผยแพร่",
      taskTitle: `ตรวจบทความฉบับร่าง ${counts.cmsDrafts} รายการ`,
      taskMeta: "CMS",
      taskPriority: "low",
      activityTitle: `บทความฉบับร่าง ${counts.cmsDrafts} รายการ`,
      activityTone: "cms",
    },
    {
      key: "res-escalated",
      label: "จองที่ส่งต่อ",
      value: counts.resEscalated,
      tone: "rose",
      href: "/dashboard/reservations?status=escalated",
      kpiNote: "ต้องประสานโรงแรม",
      taskTitle: `งานจองที่ส่งต่อ ${counts.resEscalated} รายการ`,
      taskMeta: "Reservations",
      taskPriority: "urgent",
      activityTitle: `งานจองที่ต้องส่งต่อโรงแรม ${counts.resEscalated} รายการ`,
      activityTone: "reservations",
    },
    {
      key: "solutions-approval",
      label: "โซลูชันรออนุมัติ",
      value: counts.solutionsApproval,
      tone: "brand",
      href: "/dashboard/solutions/approvals",
      kpiNote: "คิวตรวจเนื้อหา",
      taskTitle: `โซลูชันรออนุมัติ ${counts.solutionsApproval} รายการ`,
      taskMeta: "Solutions",
      taskPriority: "medium",
      activityTitle: `โซลูชันรออนุมัติ ${counts.solutionsApproval} รายการ`,
      activityTone: "solutions",
    },
    {
      key: "b2b-due",
      label: "B2B ถึงกำหนด",
      value: counts.b2bDue,
      tone: "sky",
      href: "/dashboard/b2b/activities",
      kpiNote: "งานติดตามพาร์ตเนอร์",
      taskTitle: `ติดตามพาร์ตเนอร์ ${counts.b2bDue} รายการ`,
      taskMeta: "B2B",
      taskPriority: "medium",
      activityTitle: `งานติดตามพาร์ตเนอร์ครบกำหนด ${counts.b2bDue} รายการ`,
      activityTone: "b2b",
    },
    {
      key: "training-due",
      label: "อบรมรอตรวจ",
      value: counts.trainingDue,
      tone: "amber",
      href: "/dashboard/training/approvals",
      kpiNote: "คิวอนุมัติ/ติดตาม",
      taskTitle: `งานอบรมที่รอตรวจ ${counts.trainingDue} รายการ`,
      taskMeta: "Training",
      taskPriority: "medium",
      activityTitle: `งานอบรมรอตรวจ ${counts.trainingDue} รายการ`,
      activityTone: "training",
    },
  ];
  return items.filter((item) => item.value > 0);
}

function leadTasks(counts: DashboardCounts): DashTask[] {
  return [
    ...counts.overdue.map((item) => ({
      id: `overdue-${item.id}`,
      title: item.lead.businessName || item.lead.contactName || item.title,
      meta: "เกินกำหนด",
      priority: "urgent" as const,
      href: `/dashboard/leads/${item.leadId}`,
    })),
    ...counts.dueToday.map((item) => ({
      id: `today-${item.id}`,
      title: item.lead.businessName || item.lead.contactName || item.title,
      meta: "วันนี้",
      priority: "medium" as const,
      href: `/dashboard/leads/${item.leadId}`,
    })),
  ];
}

function buildKpis(counts: DashboardCounts, modules: ModuleSignal[]): DashKpi[] {
  const leadKpis: Array<DashKpi | null> = [
    counts.webLeads > 0
      ? {
          key: "web-leads",
          label: "ลีดจากเว็บ",
          value: counts.webLeads,
          note: "แหล่งเว็บไซต์ที่ใช้งานอยู่",
          tone: "sky",
          href: "/dashboard/leads?origin=web",
        }
      : null,
    counts.firstResponseCount > 0
      ? {
          key: "first-response",
          label: "รอตอบกลับ",
          value: counts.firstResponseCount,
          note: "งานตอบครั้งแรก",
          tone: "amber",
          href: "/dashboard/sales?filter=first",
        }
      : null,
  ];

  return [
    ...leadKpis.filter(Boolean) as DashKpi[],
    ...modules.map((item) => ({
      key: item.key,
      label: item.label,
      value: item.value,
      note: item.kpiNote,
      tone: item.tone,
      href: item.href,
    })),
  ].slice(0, 4);
}

function buildActivities(
  counts: DashboardCounts,
  modules: ModuleSignal[],
  formatRelative: (value: Date) => string,
  limit: number,
): DashActivity[] {
  const leadActivity: DashActivity[] = counts.leadEvents.map((event) => ({
    id: event.id,
    title: formatLeadEventTitle(event),
    meta: formatRelative(event.createdAt),
    tone: "leads",
    href: `/dashboard/leads/${event.lead.id}`,
  }));

  const moduleActivity: DashActivity[] = modules.map((item) => ({
    id: `act-${item.key}`,
    title: item.activityTitle,
    meta: item.taskMeta,
    tone: item.activityTone,
    href: item.href,
  }));

  if (counts.webLeads > 0 && counts.leadEvents.length === 0) {
    moduleActivity.push({
      id: "act-web-leads",
      title: `ลีดใหม่จากเว็บไซต์ ${counts.webLeads} รายการ`,
      meta: "Leads",
      tone: "leads",
      href: "/dashboard/leads?origin=web",
    });
  }

  const merged: DashActivity[] = [...leadActivity];
  const seen = new Set(merged.map((item) => item.href).filter(Boolean));
  for (const item of moduleActivity) {
    if (item.href && seen.has(item.href)) continue;
    merged.push(item);
    if (item.href) seen.add(item.href);
  }
  return merged.slice(0, limit);
}

export function buildDashboardHome(
  counts: DashboardCounts,
  options: {
    canLeads: boolean;
    canReservations: boolean;
    canPartners: boolean;
    canCms: boolean;
    canSolutions: boolean;
    formatRelative: (value: Date) => string;
    taskLimit?: number;
    activityLimit?: number;
  },
) {
  const taskLimit = options.taskLimit ?? 5;
  const activityLimit = options.activityLimit ?? 5;
  const modules = moduleSignals(counts);
  const overdueCount = counts.overdue.length;
  const dueTodayCount = counts.dueToday.length;
  const openTaskTotal = overdueCount + dueTodayCount;

  const moduleTaskItems: DashTask[] = modules.map((item) => ({
    id: item.key,
    title: item.taskTitle,
    meta: item.taskMeta,
    priority: item.taskPriority,
    href: item.href,
  }));

  const allTasks = [...leadTasks(counts), ...moduleTaskItems];
  const tasks = allTasks.slice(0, taskLimit);
  const taskTotalCount = Math.max(openTaskTotal + moduleTaskItems.length, allTasks.length);

  const summaryCells = options.canLeads
    ? [
        { label: "เกินกำหนด", value: overdueCount, tone: "rose" as const },
        { label: "ถึงกำหนดวันนี้", value: dueTodayCount, tone: "brand" as const },
      ]
    : modules.slice(0, 2).length
      ? modules.slice(0, 2).map((item) => ({ label: item.label, value: item.value, tone: item.tone }))
      : [
          { label: "งานโมดูล", value: moduleTaskItems.length, tone: "brand" as const },
          { label: "พร้อมทำต่อ", value: moduleTaskItems.length > 0 ? 1 : 0, tone: "sky" as const },
        ];

  const summaryTotal = options.canLeads
    ? openTaskTotal
    : modules.reduce((sum, item) => sum + item.value, 0) || moduleTaskItems.length;

  const summaryLink = options.canLeads
    ? { href: "/dashboard/sales", label: "เปิดงานวันนี้ →" }
    : options.canReservations
      ? { href: "/dashboard/reservations", label: "เปิดงานจอง →" }
      : options.canPartners
        ? { href: "/dashboard/partners/list", label: "เปิดพาร์ตเนอร์ →" }
        : options.canCms
          ? { href: "/dashboard/cms", label: "เปิด Content Management →" }
          : options.canSolutions
            ? { href: "/dashboard/solutions", label: "เปิด Solutions →" }
            : null;

  return {
    openTaskTotal,
    tasks,
    taskTotalCount,
    kpis: buildKpis(counts, modules),
    activity: buildActivities(counts, modules, options.formatRelative, activityLimit),
    summaryTotal,
    summaryCells,
    summaryLink,
    // keep for CTA badges
    resEscalated: counts.resEscalated,
    partnerApps: counts.partnerApps,
  };
}
