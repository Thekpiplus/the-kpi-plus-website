import Link from "next/link";
import type { ReactNode, SVGProps } from "react";
import { CrmHeadingIcon } from "@/components/crm/ui/CrmHeading";

export type HeroSummaryCell = {
  label: string;
  value: number;
  tone?: "rose" | "brand" | "amber" | "sky" | "neutral";
};

function iconProps(props: SVGProps<SVGSVGElement> = {}) {
  return {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    ...props,
  };
}

function IconCalendar(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconProps(props)}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M8 3.5v3.5M16 3.5v3.5M3.5 10h17" />
    </svg>
  );
}

function IconBadge(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconProps(props)}>
      <circle cx="12" cy="8.5" r="3.25" />
      <path d="M5.5 19.5c1.4-3.2 3.7-4.8 6.5-4.8s5.1 1.6 6.5 4.8" />
    </svg>
  );
}

function IconSpark(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconProps({ width: 18, height: 18, ...props })}>
      <path d="M12 3.5v3.2M12 17.3v3.2M3.5 12h3.2M17.3 12h3.2M6.4 6.4l2.3 2.3M15.3 15.3l2.3 2.3M17.6 6.4l-2.3 2.3M8.7 15.3l-2.3 2.3" />
    </svg>
  );
}

function formatHeroDate(now = new Date()) {
  return new Intl.DateTimeFormat("th-TH", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(now);
}

function bangkokDateIso(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function HeroPanel({
  greeting,
  name,
  role,
  summaryTotal,
  summaryUnit = "รายการ",
  summaryCells,
  summaryLink,
  primaryAction,
  secondaryAction,
}: {
  greeting: string;
  name: string;
  role: string;
  summaryTotal: number;
  summaryUnit?: string;
  summaryCells: HeroSummaryCell[];
  summaryLink?: { href: string; label: string } | null;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
}) {
  const cells = summaryCells.slice(0, 2);
  const now = new Date();
  const todayLabel = formatHeroDate(now);
  const todayIso = bangkokDateIso(now);

  return (
    <section className="kpi-dash-a-hero" aria-label="แดชบอร์ดหลัก">
      <div className="kpi-dash-a-hero-main">
        <div className="kpi-dash-a-hero-meta">
          <p className="kpi-dash-a-hero-kicker">
            <IconSpark />
            <span>Dashboard</span>
          </p>
          <span className="kpi-dash-a-chip">
            <IconBadge />
            <span>{role}</span>
          </span>
          <time className="kpi-dash-a-hero-date" dateTime={todayIso}>
            <IconCalendar />
            <span>{todayLabel}</span>
          </time>
        </div>

        <div className="crm-hero-title-row kpi-dash-a-hero-title-row">
          <CrmHeadingIcon name="home" tone="brand" size="lg" />
          <h1 className="kpi-dash-a-hero-title">
            {greeting}, {name}
          </h1>
        </div>
        <p className="kpi-dash-a-hero-lead">ภาพรวมงานวันนี้และคิวที่ต้องจัดการ</p>
        <div className="kpi-dash-a-hero-actions">
          {primaryAction}
          {secondaryAction}
        </div>
      </div>

      <aside className="kpi-dash-a-summary" aria-label="งานที่ต้องจัดการ">
        <div className="kpi-dash-a-summary-head">
          <CrmHeadingIcon name="inbox" tone="brand" />
          <p className="kpi-dash-a-summary-label">งานที่ต้องจัดการ</p>
        </div>
        <p className="kpi-dash-a-summary-value">{summaryTotal}</p>
        <p className="kpi-dash-a-summary-unit">{summaryUnit}</p>
        {cells.length ? (
          <div className="kpi-dash-a-summary-grid" role="list" aria-label="รายละเอียดงาน">
            {cells.map((cell) => {
              const tone = cell.value > 0 ? cell.tone || "brand" : "neutral";
              return (
                <div key={cell.label} className={`kpi-dash-a-summary-cell is-${tone}`} role="listitem">
                  <span className="kpi-dash-a-summary-cell-label">{cell.label}</span>
                  <strong className="kpi-dash-a-summary-cell-value">{cell.value}</strong>
                </div>
              );
            })}
          </div>
        ) : null}
        {summaryLink ? (
          <Link href={summaryLink.href} className="kpi-dash-a-summary-link">
            {summaryLink.label}
          </Link>
        ) : primaryAction ? (
          <span className="kpi-dash-a-summary-link-note">ใช้ปุ่มด้านซ้ายเพื่อเริ่มงาน</span>
        ) : null}
      </aside>
    </section>
  );
}
