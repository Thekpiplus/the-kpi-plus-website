import Link from "next/link";
import type { ReactNode, SVGProps } from "react";
import { LeadsPageChrome } from "@/components/crm/leads/LeadsPageChrome";
import {
  WorkTodayBoard,
  type WorkTodayFilter,
  type WorkTodayItem,
} from "@/components/crm/leads/WorkTodayBoard";
import { CrmSectionHeading } from "@/components/crm/ui/CrmHeading";
import { NewLeadOpenButton } from "@/components/crm/ui/NewLeadModal";
import { formatLeadEventTitle } from "@/lib/crm/dashboard-feed";
import { requireUser } from "@/lib/crm/auth";
import {
  formatRelativeThai,
  formatThaiDateTime,
  ownerDueActivities,
  recentLeadEvents,
  todayLists,
} from "@/lib/crm/queries";
import { sourceLabel } from "@/lib/crm/sources";

const LISTS_TIMEOUT_MS = 5000;

function formatThaiDateToday(value = new Date()) {
  return new Intl.DateTimeFormat("th-TH", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(value);
}

function parseFilter(value?: string): WorkTodayFilter {
  if (
    value === "overdue" ||
    value === "today" ||
    value === "upcoming" ||
    value === "noNext" ||
    value === "first" ||
    value === "new"
  ) {
    return value;
  }
  return "all";
}

function iconProps(props: SVGProps<SVGSVGElement> = {}) {
  return {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    ...props,
  };
}

function IconAlert(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconProps(props)}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 8v5" />
      <path d="M12 16.25h.01" />
    </svg>
  );
}

function IconCalendar(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconProps(props)}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M8 3.5v3.5M16 3.5v3.5M3.5 10h17" />
    </svg>
  );
}

function IconReply(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconProps(props)}>
      <path d="M8.5 10.5 5 14l3.5 3.5" />
      <path d="M5 14h8.5a4.5 4.5 0 0 0 4.5-4.5V8" />
    </svg>
  );
}

function IconSpark(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconProps(props)}>
      <path d="M12 3.5v3.2M12 17.3v3.2M3.5 12h3.2M17.3 12h3.2M6.4 6.4l2.3 2.3M15.3 15.3l2.3 2.3M17.6 6.4l-2.3 2.3M8.7 15.3l-2.3 2.3" />
    </svg>
  );
}

type TodayLists = Awaited<ReturnType<typeof todayLists>>;

function emptyLists(): TodayLists {
  return {
    overdue: [],
    dueToday: [],
    upcoming: [],
    firstResponse: [],
    noNext: [],
    newLeads: [],
  };
}

function activityOwnerId(item: { ownerId?: string | null }) {
  return item.ownerId || "";
}

async function loadTodayLists(): Promise<{ lists: TodayLists; degraded: boolean }> {
  try {
    const lists = await Promise.race([
      todayLists(),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("todayLists-timeout")), LISTS_TIMEOUT_MS);
      }),
    ]);
    return { lists, degraded: false };
  } catch {
    return { lists: emptyLists(), degraded: true };
  }
}

function KpiCard({
  href,
  className,
  label,
  value,
  hint,
  icon,
}: {
  href: string;
  className: string;
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
}) {
  return (
    <Link href={href} className={className}>
      <span className="kpi-leads-stat-top">
        <span className="kpi-leads-stat-label">{label}</span>
        <span className="kpi-leads-stat-icon" aria-hidden="true">
          {icon}
        </span>
      </span>
      <strong className="kpi-leads-stat-value">{value}</strong>
      <span className="kpi-leads-stat-hint">{hint}</span>
    </Link>
  );
}

export default async function WorkHomePage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const filter = parseFilter(params.filter);
  const q = params.q?.trim() ?? "";
  const user = await requireUser();

  const [{ lists, degraded }, events, myDue] = await Promise.all([
    loadTodayLists(),
    recentLeadEvents(8).catch(() => [] as Awaited<ReturnType<typeof recentLeadEvents>>),
    ownerDueActivities(user.id).catch(() => ({ overdue: [], dueToday: [] })),
  ]);

  const seen = new Set<string>();
  const items: WorkTodayItem[] = [];

  function pushItem(item: WorkTodayItem) {
    if (seen.has(item.leadId)) return;
    seen.add(item.leadId);
    items.push(item);
  }

  for (const item of lists.overdue) {
    pushItem({
      key: `overdue-${item.id}`,
      activityId: item.id,
      leadId: item.lead.id,
      contactName: item.lead.contactName,
      businessName: item.lead.businessName || item.lead.formName || "ไม่มีชื่อกิจการ",
      scope: item.lead.stage?.nameTh || item.title,
      channel: sourceLabel(item.lead.source),
      lastContactLabel: formatRelativeThai(item.lead.lastContactAt),
      dueLabel: formatThaiDateTime(item.dueAt),
      status: "overdue",
      title: item.title,
      mine: activityOwnerId(item) === user.id,
    });
  }

  for (const item of lists.dueToday) {
    pushItem({
      key: `today-${item.id}`,
      activityId: item.id,
      leadId: item.lead.id,
      contactName: item.lead.contactName,
      businessName: item.lead.businessName || item.lead.formName || "ไม่มีชื่อกิจการ",
      scope: item.lead.stage?.nameTh || item.title,
      channel: sourceLabel(item.lead.source),
      lastContactLabel: formatRelativeThai(item.lead.lastContactAt),
      dueLabel: formatThaiDateTime(item.dueAt),
      status: "today",
      title: item.title,
      mine: activityOwnerId(item) === user.id,
    });
  }

  for (const item of lists.upcoming) {
    pushItem({
      key: `upcoming-${item.id}`,
      activityId: item.id,
      leadId: item.lead.id,
      contactName: item.lead.contactName,
      businessName: item.lead.businessName || item.lead.formName || "ไม่มีชื่อกิจการ",
      scope: item.lead.stage?.nameTh || item.title,
      channel: sourceLabel(item.lead.source),
      lastContactLabel: formatRelativeThai(item.lead.lastContactAt),
      dueLabel: formatThaiDateTime(item.dueAt),
      status: "upcoming",
      title: item.title,
      mine: activityOwnerId(item) === user.id,
    });
  }

  for (const lead of lists.noNext) {
    pushItem({
      key: `nonext-${lead.id}`,
      leadId: lead.id,
      contactName: lead.contactName,
      businessName: lead.businessName || lead.formName || "ไม่มีชื่อกิจการ",
      scope: lead.stage?.nameTh || "ยังไม่มีงานถัดไป",
      channel: sourceLabel(lead.source),
      lastContactLabel: formatRelativeThai(lead.lastContactAt || lead.createdAt),
      status: "noNext",
      mine: lead.ownerId === user.id,
    });
  }

  for (const item of lists.firstResponse) {
    pushItem({
      key: `first-${item.id}`,
      activityId: item.id,
      leadId: item.lead.id,
      contactName: item.lead.contactName,
      businessName: item.lead.businessName || item.lead.formName || "ไม่มีชื่อกิจการ",
      scope: item.lead.stage?.nameTh || "รอตอบครั้งแรก",
      channel: sourceLabel(item.lead.source),
      lastContactLabel: formatRelativeThai(item.lead.lastContactAt || item.createdAt),
      status: "first",
      title: item.title,
      mine: activityOwnerId(item) === user.id,
    });
  }

  for (const lead of lists.newLeads) {
    pushItem({
      key: `new-${lead.id}`,
      leadId: lead.id,
      contactName: lead.contactName,
      businessName: lead.businessName || lead.formName || "ไม่มีชื่อกิจการ",
      scope: lead.stage?.nameTh || "ลีดใหม่",
      channel: sourceLabel(lead.source),
      lastContactLabel: formatRelativeThai(lead.lastContactAt || lead.createdAt),
      status: "new",
      mine: lead.ownerId === user.id,
    });
  }

  const counts = {
    all: items.length,
    overdue: items.filter((item) => item.status === "overdue").length,
    today: items.filter((item) => item.status === "today").length,
    upcoming: items.filter((item) => item.status === "upcoming").length,
    noNext: items.filter((item) => item.status === "noNext").length,
    first: items.filter((item) => item.status === "first").length,
    new: items.filter((item) => item.status === "new").length,
  };

  const myDueCount = myDue.overdue.length + myDue.dueToday.length;
  const todayLabel = formatThaiDateToday();
  const notices: ReactNode[] = [];
  if (myDueCount > 0) {
    notices.push(
      <span key="mine">
        คุณมีงานที่ต้องทำ {myDue.overdue.length} เกินกำหนด · {myDue.dueToday.length} วันนี้{" "}
        <Link href="/dashboard/work?filter=overdue" className="kpi-leads-inline-link">
          ดูงานของฉัน
        </Link>
      </span>,
    );
  }
  if (params.saved === "1") {
    notices.push("บันทึกผลการติดตามแล้ว — รายการจะอัปเดตตามคิวงาน");
  }
  if (degraded) {
    notices.push(
      <span key="degraded">
        โหลดคิวงานไม่ทันเวลา — แสดงรายการว่างชั่วคราว{" "}
        <Link href="/dashboard/work" className="kpi-leads-inline-link">
          ลองโหลดใหม่
        </Link>
      </span>,
    );
  }

  function kpiHref(next: WorkTodayFilter) {
    const query = new URLSearchParams();
    if (next !== "all") query.set("filter", next);
    if (q) query.set("q", q);
    const value = query.toString();
    return value ? `/dashboard/work?${value}` : "/dashboard/work";
  }

  // Side panel shows only a short snapshot; the board remains the full new-lead queue.
  const newestLeads = lists.newLeads.slice(0, 4);

  return (
    <LeadsPageChrome
      title="ต้องติดต่อวันนี้"
      description={`${todayLabel} · คิวติดตามตามความเร่งด่วน`}
      notice={
        notices.length
          ? notices.map((item, index) => (
              <p key={index} className={index > 0 ? "kpi-leads-notice-extra" : undefined}>
                {item}
              </p>
            ))
          : null
      }
      actions={
        <>
          <NewLeadOpenButton className="kpi-leads-btn-primary">เพิ่มลีดใหม่</NewLeadOpenButton>
          <Link href="/dashboard/pipeline" className="kpi-leads-btn-secondary">
            ดู Pipeline
          </Link>
        </>
      }
    >
      <section className="kpi-leads-kpi" aria-label="สรุปงานวันนี้">
        <KpiCard
          href={kpiHref("overdue")}
          className={`kpi-leads-stat is-overdue${counts.overdue > 0 ? " has-value" : ""}${
            filter === "overdue" ? " is-selected" : ""
          }`}
          label="เกินกำหนด"
          value={counts.overdue}
          hint="ต้องติดตามก่อน"
          icon={<IconAlert />}
        />
        <KpiCard
          href={kpiHref("today")}
          className={`kpi-leads-stat is-today${filter === "today" ? " is-selected" : ""}`}
          label="ถึงกำหนดวันนี้"
          value={counts.today}
          hint="คิววันนี้"
          icon={<IconCalendar />}
        />
        <KpiCard
          href={kpiHref("first")}
          className={`kpi-leads-stat is-waiting${filter === "first" ? " is-selected" : ""}`}
          label="รอตอบกลับ"
          value={counts.first}
          hint="ตอบครั้งแรก"
          icon={<IconReply />}
        />
        <KpiCard
          href={kpiHref("new")}
          className={`kpi-leads-stat is-new${filter === "new" ? " is-selected" : ""}`}
          label="ลีดใหม่"
          value={counts.new}
          hint="ขั้นเริ่มต้น"
          icon={<IconSpark />}
        />
      </section>

      <div className="kpi-leads-layout">
        <div className="kpi-leads-main-stack">
          <WorkTodayBoard items={items} filter={filter} q={q} counts={counts} />
        </div>

        <aside className="kpi-leads-side-stack" aria-label="ภาพรวมด้านข้าง">
          <section className="kpi-leads-panel">
            <header className="kpi-leads-panel-head">
              <CrmSectionHeading
                title="ลีดใหม่ล่าสุด"
                icon="users"
                tone="brand"
                href="/dashboard/work"
                description={
                  <>
                    สแนปช็อตสั้น ·{" "}
                    <Link href={kpiHref("new")} className="kpi-leads-inline-link">
                      ดูคิวทั้งหมด
                    </Link>
                  </>
                }
              />
            </header>
            {newestLeads.length === 0 ? (
              <div className="kpi-leads-empty">
                <h3>ยังไม่มีลีดใหม่</h3>
                <p>ลีดที่เข้าขั้นเริ่มต้นจะแสดงที่นี่</p>
              </div>
            ) : (
              <ul className="kpi-leads-side-list">
                {newestLeads.map((lead) => (
                  <li key={lead.id} className="kpi-leads-side-item">
                    <span className="kpi-leads-side-dot" aria-hidden="true" />
                    <div>
                      <Link href={`/dashboard/leads/${lead.id}`}>
                        <strong>{lead.contactName}</strong>
                      </Link>
                      <em>{lead.businessName || lead.formName || "ไม่มีชื่อกิจการ"}</em>
                      <span>
                        {sourceLabel(lead.source)} · {formatRelativeThai(lead.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="kpi-leads-panel">
            <header className="kpi-leads-panel-head">
              <CrmSectionHeading
                title="กิจกรรมล่าสุด"
                icon="history"
                tone="sky"
                href="/dashboard/work"
                description="เหตุการณ์จากลีดในระบบ"
              />
            </header>
            {events.length === 0 ? (
              <div className="kpi-leads-empty">
                <h3>ยังไม่มีกิจกรรม</h3>
                <p>เมื่อมีการติดตามหรือเปลี่ยนขั้น จะแสดงที่นี่</p>
              </div>
            ) : (
              <ul className="kpi-leads-side-list">
                {events.map((event) => (
                  <li key={event.id} className="kpi-leads-side-item">
                    <span className="kpi-leads-side-dot" aria-hidden="true" />
                    <div>
                      <Link href={`/dashboard/leads/${event.lead.id}`}>
                        <strong>{formatLeadEventTitle(event)}</strong>
                      </Link>
                      <em>
                        {event.lead.contactName}
                        {event.lead.businessName ? ` · ${event.lead.businessName}` : ""}
                      </em>
                      <span>{formatRelativeThai(event.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="kpi-leads-panel">
            <header className="kpi-leads-panel-head">
              <CrmSectionHeading
                title="ช่องทางที่ลีดเข้ามา"
                icon="megaphone"
                tone="amber"
                href="/dashboard/leads?view=channel"
                description="วิเคราะห์สัดส่วนอยู่ที่หน้ารายการลีด"
              />
            </header>
            <p className="kpi-leads-side-blurb">
              หน้านี้โฟกัสคิวติดต่อวันนี้ — เปิดมุมมองช่องทางเมื่อต้องการเจาะพอร์ตโฟลิโอ
            </p>
            <Link href="/dashboard/leads?view=channel" className="kpi-leads-btn-secondary kpi-leads-side-cta">
              เปิดแยกตามช่องทาง →
            </Link>
          </section>
        </aside>
      </div>
    </LeadsPageChrome>
  );
}
