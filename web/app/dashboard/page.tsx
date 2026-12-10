import Link from "next/link";
import { Suspense } from "react";
import {
  ActivityFeed,
  HeroPanel,
  KpiStrip,
  TaskQueue,
  type DashActivity,
  type DashKpi,
  type DashTask,
} from "@/components/crm/dashboard";
import "@/components/crm/dashboard/tokens.css";
import { NewLeadOpenButton } from "@/components/crm/ui/NewLeadModal";
import { greetingForHour } from "@/components/crm/ui/OverviewHero";
import { requireUser } from "@/lib/crm/auth";
import { formatLeadEventTitle } from "@/lib/crm/dashboard-feed";
import { hasModule } from "@/lib/crm/modules";
import { formatRelativeThai, leadOriginCounts, recentLeadEvents, todayLists } from "@/lib/crm/queries";
import { roleLabel } from "@/lib/crm/roles";
import { b2bOpsOverview } from "@/lib/b2b-ops/queries";
import { cmsOverview } from "@/lib/cms/queries";
import { partnerOverview } from "@/lib/partners/queries";
import { reservationOpsOverview } from "@/lib/reservations-ops/queries";
import { solutionsOpsOverview } from "@/lib/solutions-ops/queries";
import { trainingOpsOverview } from "@/lib/training-ops/queries";

const TASK_LIMIT = 5;
const ACTIVITY_LIMIT = 5;

function DashboardPending({ name }: { name: string }) {
  return (
    <div className="kpi-dash-a" aria-busy="true" aria-label="กำลังโหลดแดชบอร์ด">
      <div className="kpi-dash-a-hero">
        <div className="kpi-dash-a-skeleton" />
        <div className="kpi-dash-a-skeleton" />
      </div>
      <div className="kpi-dash-a-kpi">
        <div className="kpi-dash-a-skeleton" />
        <div className="kpi-dash-a-skeleton" />
        <div className="kpi-dash-a-skeleton" />
        <div className="kpi-dash-a-skeleton" />
      </div>
      <p className="sr-only">{name ? `สวัสดี ${name}` : "กำลังโหลดงานวันนี้"}</p>
    </div>
  );
}

export default async function AdminHomePage() {
  const user = await requireUser();
  return (
    <Suspense fallback={<DashboardPending name={user.name} />}>
      <DashboardHome user={user} />
    </Suspense>
  );
}

async function DashboardHome({
  user,
}: {
  user: Awaited<ReturnType<typeof requireUser>>;
}) {
  const canLeads = hasModule(user, "leads");
  const canCms = hasModule(user, "cms");
  const canPartners = hasModule(user, "partners");
  const canReservations = hasModule(user, "reservations");
  const canB2b = hasModule(user, "b2b");
  const canTraining = hasModule(user, "training");
  const canSolutions = hasModule(user, "solutions");

  const [lists, origins, partners, cms, reservations, b2b, training, solutions, leadEvents] = await Promise.all([
    canLeads
      ? todayLists()
      : Promise.resolve({ overdue: [], dueToday: [], firstResponse: [], newLeads: [] }),
    canLeads ? leadOriginCounts() : Promise.resolve({ web: 0, manual: 0 }),
    canPartners
      ? partnerOverview().catch(() => ({
          applications: 0,
          referrals: 0,
          commissions: 0,
          payouts: 0,
          overdue: 0,
        }))
      : Promise.resolve({ applications: 0, referrals: 0, commissions: 0, payouts: 0, overdue: 0 }),
    canCms
      ? cmsOverview().catch(() => ({ pages: 0, insights: 0, drafts: 0, media: 0 }))
      : Promise.resolve({ pages: 0, insights: 0, drafts: 0, media: 0 }),
    canReservations
      ? reservationOpsOverview().catch(() => ({ open: 0, due: 0, escalated: 0 }))
      : Promise.resolve({ open: 0, due: 0, escalated: 0 }),
    canB2b ? b2bOpsOverview(user).catch(() => ({ total: 0, active: 0, due: 0, pendingRates: 0 })) : Promise.resolve({ total: 0, active: 0, due: 0, pendingRates: 0 }),
    canTraining
      ? trainingOpsOverview(user).catch(() => ({ total: 0, live: 0, due: 0 }))
      : Promise.resolve({ total: 0, live: 0, due: 0 }),
    canSolutions
      ? solutionsOpsOverview().catch(() => ({
          total: 0,
          byStatus: {} as Record<string, number>,
          byDepartment: {},
          dueReview: 0,
          needsApproval: 0,
          imagePending: 0,
          categories: 0,
        }))
      : Promise.resolve({
          total: 0,
          byStatus: {} as Record<string, number>,
          byDepartment: {},
          dueReview: 0,
          needsApproval: 0,
          imagePending: 0,
          categories: 0,
        }),
    canLeads ? recentLeadEvents(6).catch(() => []) : Promise.resolve([]),
  ]);

  const dueTodayCount = lists.dueToday.length;
  const overdueCount = lists.overdue.length;
  const openTaskTotal = dueTodayCount + overdueCount;
  const greeting = greetingForHour();

  const leadTasks: DashTask[] = [
    ...lists.overdue.map((item) => ({
      id: `overdue-${item.id}`,
      title: item.lead.businessName || item.lead.contactName || item.title,
      meta: "เกินกำหนด",
      priority: "urgent" as const,
      href: `/dashboard/leads/${item.leadId}`,
    })),
    ...lists.dueToday.map((item) => ({
      id: `today-${item.id}`,
      title: item.lead.businessName || item.lead.contactName || item.title,
      meta: "วันนี้",
      priority: "medium" as const,
      href: `/dashboard/leads/${item.leadId}`,
    })),
  ];

  const moduleTasks: DashTask[] = [];
  if (canCms && cms.drafts > 0) {
    moduleTasks.push({
      id: "cms-drafts",
      title: `ตรวจบทความฉบับร่าง ${cms.drafts} รายการ`,
      meta: "CMS",
      priority: "low",
      href: "/dashboard/cms/insights",
    });
  }
  if (canPartners && partners.applications > 0) {
    moduleTasks.push({
      id: "partners-apps",
      title: `อนุมัติพาร์ตเนอร์ ${partners.applications} รายการ`,
      meta: "Partners",
      priority: "medium",
      href: "/dashboard/partners/list",
    });
  }
  if (canB2b && b2b.due > 0) {
    moduleTasks.push({
      id: "b2b-due",
      title: `ติดตามพาร์ตเนอร์ ${b2b.due} รายการ`,
      meta: "B2B",
      priority: "medium",
      href: "/dashboard/b2b/activities",
    });
  }
  if (canTraining && training.due > 0) {
    moduleTasks.push({
      id: "training-due",
      title: `งานอบรมที่รอตรวจ ${training.due} รายการ`,
      meta: "Training",
      priority: "medium",
      href: "/dashboard/training/approvals",
    });
  }
  if (canReservations && reservations.escalated > 0) {
    moduleTasks.push({
      id: "reservations-escalated",
      title: `งานจองที่ส่งต่อ ${reservations.escalated} รายการ`,
      meta: "Reservations",
      priority: "urgent",
      href: "/dashboard/reservations?status=escalated",
    });
  }
  if (canSolutions && solutions.needsApproval > 0) {
    moduleTasks.push({
      id: "solutions-approval",
      title: `โซลูชันรออนุมัติ ${solutions.needsApproval} รายการ`,
      meta: "Solutions",
      priority: "medium",
      href: "/dashboard/solutions/approvals",
    });
  }

  const allTasks = [...leadTasks, ...moduleTasks];
  const tasks = allTasks.slice(0, TASK_LIMIT);
  const taskTotalCount = Math.max(openTaskTotal + moduleTasks.length, allTasks.length);

  const activities: DashActivity[] = [];
  for (const event of leadEvents) {
    activities.push({
      id: event.id,
      title: formatLeadEventTitle(event),
      meta: formatRelativeThai(event.createdAt),
      tone: "leads",
      href: `/dashboard/leads/${event.lead.id}`,
    });
  }

  const moduleActivity: DashActivity[] = [
    canPartners && partners.applications > 0
      ? {
          id: "act-partners",
          title: `คำขอพาร์ตเนอร์รออนุมัติ ${partners.applications} รายการ`,
          meta: "Partners",
          tone: "partners" as const,
          href: "/dashboard/partners/list",
        }
      : null,
    canCms && cms.drafts > 0
      ? {
          id: "act-cms",
          title: `บทความฉบับร่าง ${cms.drafts} รายการ`,
          meta: "CMS",
          tone: "cms" as const,
          href: "/dashboard/cms/insights",
        }
      : null,
    canReservations && reservations.escalated > 0
      ? {
          id: "act-reservations",
          title: `งานจองที่ต้องส่งต่อโรงแรม ${reservations.escalated} รายการ`,
          meta: "Reservations",
          tone: "reservations" as const,
          href: "/dashboard/reservations?status=escalated",
        }
      : null,
    canB2b && b2b.due > 0
      ? {
          id: "act-b2b",
          title: `งานติดตามพาร์ตเนอร์ครบกำหนด ${b2b.due} รายการ`,
          meta: "B2B",
          tone: "b2b" as const,
          href: "/dashboard/b2b/activities",
        }
      : null,
    canTraining && training.due > 0
      ? {
          id: "act-training",
          title: `งานอบรมรอตรวจ ${training.due} รายการ`,
          meta: "Training",
          tone: "training" as const,
          href: "/dashboard/training/approvals",
        }
      : null,
    canSolutions && solutions.needsApproval > 0
      ? {
          id: "act-solutions",
          title: `โซลูชันรออนุมัติ ${solutions.needsApproval} รายการ`,
          meta: "Solutions",
          tone: "solutions" as const,
          href: "/dashboard/solutions/approvals",
        }
      : null,
    canLeads && origins.web > 0 && leadEvents.length === 0
      ? {
          id: "act-web-leads",
          title: `ลีดใหม่จากเว็บไซต์ ${origins.web} รายการ`,
          meta: "Leads",
          tone: "leads" as const,
          href: "/dashboard/leads?origin=web",
        }
      : null,
  ].filter(Boolean) as DashActivity[];

  // Lead timeline first, then module snapshots that are not already covered by the same href.
  const seenHrefs = new Set(activities.map((item) => item.href).filter(Boolean));
  for (const item of moduleActivity) {
    if (item.href && seenHrefs.has(item.href)) continue;
    activities.push(item);
    if (item.href) seenHrefs.add(item.href);
  }
  const activity = activities.slice(0, ACTIVITY_LIMIT);

  // KPI strip complements hero — avoid repeating overdue / due-today.
  const kpiCandidates: DashKpi[] = [
    canLeads
      ? {
          key: "web-leads",
          label: "ลีดจากเว็บ",
          value: origins.web,
          note: "แหล่งเว็บไซต์ที่ใช้งานอยู่",
          tone: "sky",
          href: "/dashboard/leads?origin=web",
        }
      : null,
    canLeads
      ? {
          key: "first-response",
          label: "รอตอบกลับ",
          value: lists.firstResponse.length,
          note: "งานตอบครั้งแรก",
          tone: "amber",
          href: "/dashboard/sales?filter=first",
        }
      : null,
    canPartners
      ? {
          key: "partner-apps",
          label: "พาร์ตเนอร์รออนุมัติ",
          value: partners.applications,
          note: "ต้องตรวจก่อนเปิดใช้",
          tone: "brand",
          href: "/dashboard/partners/list",
        }
      : null,
    canCms
      ? {
          key: "cms-drafts",
          label: "ฉบับร่าง CMS",
          value: cms.drafts,
          note: "บทความยังไม่เผยแพร่",
          tone: "amber",
          href: "/dashboard/cms/insights",
        }
      : null,
    canReservations
      ? {
          key: "res-escalated",
          label: "จองที่ส่งต่อ",
          value: reservations.escalated,
          note: "ต้องประสานโรงแรม",
          tone: "rose",
          href: "/dashboard/reservations?status=escalated",
        }
      : null,
    canSolutions
      ? {
          key: "solutions-approval",
          label: "โซลูชันรออนุมัติ",
          value: solutions.needsApproval,
          note: "คิวตรวจเนื้อหา",
          tone: "brand",
          href: "/dashboard/solutions/approvals",
        }
      : null,
    canB2b
      ? {
          key: "b2b-due",
          label: "B2B ถึงกำหนด",
          value: b2b.due,
          note: "งานติดตามพาร์ตเนอร์",
          tone: "sky",
          href: "/dashboard/b2b/activities",
        }
      : null,
    canTraining
      ? {
          key: "training-due",
          label: "อบรมรอตรวจ",
          value: training.due,
          note: "คิวอนุมัติ/ติดตาม",
          tone: "amber",
          href: "/dashboard/training/approvals",
        }
      : null,
  ].filter(Boolean) as DashKpi[];

  const kpis = kpiCandidates.filter((item) => item.value > 0).slice(0, 4);

  const moduleSummaryCandidates = [
    canPartners && partners.applications > 0
      ? { label: "พาร์ตเนอร์รออนุมัติ", value: partners.applications, tone: "brand" as const }
      : null,
    canCms && cms.drafts > 0
      ? { label: "ฉบับร่าง CMS", value: cms.drafts, tone: "amber" as const }
      : null,
    canReservations && reservations.escalated > 0
      ? { label: "จองที่ส่งต่อ", value: reservations.escalated, tone: "rose" as const }
      : null,
    canSolutions && solutions.needsApproval > 0
      ? { label: "โซลูชันรออนุมัติ", value: solutions.needsApproval, tone: "brand" as const }
      : null,
    canB2b && b2b.due > 0
      ? { label: "B2B ถึงกำหนด", value: b2b.due, tone: "sky" as const }
      : null,
    canTraining && training.due > 0
      ? { label: "อบรมรอตรวจ", value: training.due, tone: "amber" as const }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: number; tone: "rose" | "brand" | "amber" | "sky" }>;

  const summaryCells = canLeads
    ? [
        { label: "เกินกำหนด", value: overdueCount, tone: "rose" as const },
        { label: "ถึงกำหนดวันนี้", value: dueTodayCount, tone: "brand" as const },
      ]
    : moduleSummaryCandidates.slice(0, 2).length
      ? moduleSummaryCandidates.slice(0, 2)
      : [
          { label: "งานโมดูล", value: moduleTasks.length, tone: "brand" as const },
          { label: "พร้อมทำต่อ", value: moduleTasks.length > 0 ? 1 : 0, tone: "sky" as const },
        ];

  const summaryTotal = canLeads
    ? openTaskTotal
    : moduleSummaryCandidates.reduce((sum, cell) => sum + cell.value, 0) || moduleTasks.length;

  const summaryLink = canLeads
    ? { href: "/dashboard/sales", label: "เปิดงานวันนี้ →" }
    : canReservations
      ? { href: "/dashboard/reservations", label: "เปิดงานจอง →" }
      : canPartners
        ? { href: "/dashboard/partners/list", label: "เปิดพาร์ตเนอร์ →" }
        : canCms
          ? { href: "/dashboard/cms", label: "เปิด Content Management →" }
          : canSolutions
            ? { href: "/dashboard/solutions", label: "เปิด Solutions →" }
            : null;

  const primaryAction = canLeads ? (
    <Link href="/dashboard/sales" className="kpi-dash-a-btn is-dark">
      งานที่ต้องทำวันนี้
      {openTaskTotal > 0 ? <span className="kpi-dash-a-btn-count">{openTaskTotal}</span> : null}
    </Link>
  ) : canReservations ? (
    <Link href="/dashboard/reservations" className="kpi-dash-a-btn is-dark">
      เปิดงานจอง
      {reservations.escalated > 0 ? <span className="kpi-dash-a-btn-count">{reservations.escalated}</span> : null}
    </Link>
  ) : canPartners ? (
    <Link href="/dashboard/partners/list" className="kpi-dash-a-btn is-dark">
      ตรวจพาร์ตเนอร์
      {partners.applications > 0 ? <span className="kpi-dash-a-btn-count">{partners.applications}</span> : null}
    </Link>
  ) : canCms ? (
    <Link href="/dashboard/cms" className="kpi-dash-a-btn is-dark">
      เปิด Content Management
    </Link>
  ) : canSolutions ? (
    <Link href="/dashboard/solutions" className="kpi-dash-a-btn is-dark">
      เปิด Solutions
    </Link>
  ) : null;

  // Secondary CTA should match the hero's primary job — not jump to CMS create while sales work is open.
  const secondaryAction = canLeads ? (
    <NewLeadOpenButton className="kpi-dash-a-btn is-light">+ คีย์ลีดใหม่</NewLeadOpenButton>
  ) : canPartners ? (
    <Link href="/dashboard/partners/new" className="kpi-dash-a-btn is-light">
      + เพิ่มพาร์ตเนอร์
    </Link>
  ) : canCms ? (
    <Link href="/dashboard/cms/insights/new" className="kpi-dash-a-btn is-light">
      + สร้างเนื้อหาใหม่
    </Link>
  ) : null;

  return (
    <div className="kpi-dash-a">
      <HeroPanel
        greeting={greeting}
        name={user.name || "ทีม KPI Plus"}
        role={roleLabel(user.role)}
        summaryTotal={summaryTotal}
        summaryCells={summaryCells}
        summaryLink={summaryLink}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
      />

      <KpiStrip items={kpis} />

      <nav className="kpi-dash-a-jump" aria-label="ข้ามไปส่วนหลัก">
        <a href="#dash-tasks" className="kpi-dash-a-jump-card">
          <span>งานที่ต้องดำเนินการ</span>
          <strong>{taskTotalCount}</strong>
        </a>
        <a href="#dash-activity" className="kpi-dash-a-jump-card">
          <span>กิจกรรมสำคัญล่าสุด</span>
          <strong>{activity.length}</strong>
        </a>
      </nav>

      <div className="kpi-dash-a-split">
        <TaskQueue
          tasks={tasks}
          totalCount={taskTotalCount}
          headerAction={
            canLeads ? (
              <Link href="/dashboard/sales" className="kpi-dash-a-summary-link">
                ดูงานวันนี้
              </Link>
            ) : canReservations ? (
              <Link href="/dashboard/reservations" className="kpi-dash-a-summary-link">
                ดูงานจอง
              </Link>
            ) : null
          }
          emptyAction={
            canLeads ? (
              <NewLeadOpenButton className="kpi-dash-a-btn is-brand">สร้างคิวใหม่</NewLeadOpenButton>
            ) : canCms ? (
              <Link href="/dashboard/cms/insights/new" className="kpi-dash-a-btn is-brand">
                สร้างเนื้อหาใหม่
              </Link>
            ) : null
          }
        />

        <ActivityFeed items={activity} />
      </div>
    </div>
  );
}
