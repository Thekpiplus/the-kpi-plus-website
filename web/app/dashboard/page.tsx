import Link from "next/link";
import { Suspense } from "react";
import { ActivityFeed, HeroPanel, KpiStrip, TaskQueue } from "@/components/crm/dashboard";
import "@/components/crm/dashboard/tokens.css";
import { NewLeadOpenButton } from "@/components/crm/ui/NewLeadModal";
import { greetingForHour } from "@/components/crm/ui/OverviewHero";
import { requireUser } from "@/lib/crm/auth";
import { buildDashboardHome } from "@/lib/crm/dashboard-feed";
import { hasModule } from "@/lib/crm/modules";
import {
  formatRelativeThai,
  leadOriginCounts,
  ownerDueActivities,
  recentLeadEvents,
  todayLists,
} from "@/lib/crm/queries";
import { roleLabel } from "@/lib/crm/roles";
import { b2bOpsOverview } from "@/lib/b2b-ops/queries";
import { cmsOverview } from "@/lib/cms/queries";
import { partnerOverview } from "@/lib/partners/queries";
import { reservationOpsOverview } from "@/lib/reservations-ops/queries";
import { solutionsOpsOverview } from "@/lib/solutions-ops/queries";
import { trainingOpsOverview } from "@/lib/training-ops/queries";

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

async function safeCount(load: () => Promise<number>) {
  try {
    return await load();
  } catch {
    return 0;
  }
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

  const [lists, webLeads, partnerApps, cmsDrafts, resEscalated, b2bDue, trainingDue, solutionsApproval, leadEvents, myDue] =
    await Promise.all([
      canLeads
        ? todayLists()
        : Promise.resolve({
            overdue: [],
            dueToday: [],
            upcoming: [],
            firstResponse: [],
            noNext: [],
            newLeads: [],
          }),
      canLeads ? safeCount(async () => (await leadOriginCounts()).web) : 0,
      canPartners ? safeCount(async () => (await partnerOverview()).applications) : 0,
      canCms ? safeCount(async () => (await cmsOverview()).drafts) : 0,
      canReservations ? safeCount(async () => (await reservationOpsOverview()).escalated) : 0,
      canB2b ? safeCount(async () => (await b2bOpsOverview(user)).due) : 0,
      canTraining ? safeCount(async () => (await trainingOpsOverview(user)).due) : 0,
      canSolutions ? safeCount(async () => (await solutionsOpsOverview()).needsApproval) : 0,
      canLeads ? recentLeadEvents(6).catch(() => []) : Promise.resolve([]),
      canLeads
        ? ownerDueActivities(user.id).catch(() => ({ overdue: [], dueToday: [] }))
        : Promise.resolve({ overdue: [], dueToday: [] }),
    ]);
  const myDueTotal = myDue.overdue.length + myDue.dueToday.length;

  const home = buildDashboardHome(
    {
      overdue: lists.overdue,
      dueToday: lists.dueToday,
      firstResponseCount: lists.firstResponse.length,
      webLeads,
      partnerApps,
      cmsDrafts,
      resEscalated,
      b2bDue,
      trainingDue,
      solutionsApproval,
      leadEvents,
    },
    {
      canLeads,
      canReservations,
      canPartners,
      canCms,
      canSolutions,
      formatRelative: formatRelativeThai,
    },
  );

  const primaryAction = canLeads ? (
    <Link href="/dashboard/work" className="kpi-dash-a-btn is-dark">
      งานที่ต้องทำวันนี้
      {home.openTaskTotal > 0 ? <span className="kpi-dash-a-btn-count">{home.openTaskTotal}</span> : null}
    </Link>
  ) : canReservations ? (
    <Link href="/dashboard/reservations" className="kpi-dash-a-btn is-dark">
      เปิดงานจอง
      {home.resEscalated > 0 ? <span className="kpi-dash-a-btn-count">{home.resEscalated}</span> : null}
    </Link>
  ) : canPartners ? (
    <Link href="/dashboard/partners/list" className="kpi-dash-a-btn is-dark">
      ตรวจพาร์ตเนอร์
      {home.partnerApps > 0 ? <span className="kpi-dash-a-btn-count">{home.partnerApps}</span> : null}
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
        greeting={greetingForHour()}
        name={user.name || "ทีม KPI Plus"}
        role={roleLabel(user.role)}
        summaryTotal={home.summaryTotal}
        summaryCells={home.summaryCells}
        summaryLink={home.summaryLink}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
      />

      {canLeads && myDueTotal > 0 ? (
        <p className="kpi-dash-a-alert" role="status">
          งานของคุณถึงกำหนดแล้ว — เกินกำหนด {myDue.overdue.length} · วันนี้ {myDue.dueToday.length}{" "}
          <Link href="/dashboard/work?filter=overdue" className="kpi-dash-a-alert-link">
            เปิดคิวงาน
          </Link>
        </p>
      ) : null}

      <KpiStrip items={home.kpis} />

      <nav className="kpi-dash-a-jump" aria-label="ข้ามไปส่วนหลัก">
        <a href="#dash-tasks" className="kpi-dash-a-jump-card">
          <span>งานที่ต้องดำเนินการ</span>
          <strong>{home.taskTotalCount}</strong>
        </a>
        <a href="#dash-activity" className="kpi-dash-a-jump-card">
          <span>กิจกรรมสำคัญล่าสุด</span>
          <strong>{home.activity.length}</strong>
        </a>
      </nav>

      <div className="kpi-dash-a-split">
        <TaskQueue
          tasks={home.tasks}
          totalCount={home.taskTotalCount}
          headerAction={
            canLeads ? (
              <Link href="/dashboard/work" className="kpi-dash-a-summary-link">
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
        <ActivityFeed items={home.activity} />
      </div>
    </div>
  );
}
