import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import type { DashKpi } from "./types";

function iconBase(props: SVGProps<SVGSVGElement> = {}) {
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

function IconGlobe(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M3.75 12h16.5M12 3.75c2.4 2.6 3.6 5.4 3.6 8.25S14.4 17.65 12 20.25c-2.4-2.6-3.6-5.4-3.6-8.25S9.6 6.35 12 3.75Z" />
    </svg>
  );
}

function IconReply(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <path d="M8.5 10.5 5 14l3.5 3.5" />
      <path d="M5 14h8.5a4.5 4.5 0 0 0 4.5-4.5V8" />
      <path d="M9 7h9.5a1.5 1.5 0 0 1 1.5 1.5V12" />
    </svg>
  );
}

function IconPartners(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <circle cx="8.5" cy="8" r="2.75" />
      <circle cx="15.5" cy="8" r="2.75" />
      <path d="M3.75 18.5c.7-2.7 2.4-4.1 4.75-4.1s4.05 1.4 4.75 4.1" />
      <path d="M10.75 18.5c.7-2.7 2.4-4.1 4.75-4.1s4.05 1.4 4.75 4.1" />
    </svg>
  );
}

function IconDraft(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <path d="M7 3.75h7.2L19.5 9v11.25a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.75a1 1 0 0 1 1-1Z" />
      <path d="M14 3.75V9h5.5M8.5 13h7M8.5 16.5h5" />
    </svg>
  );
}

function IconBooking(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <path d="M5 10.5h14v8.75a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V10.5Z" />
      <path d="M8 10.5V7.75A4 4 0 0 1 12 3.75a4 4 0 0 1 4 4V10.5" />
      <path d="M9.5 14.25h5" />
    </svg>
  );
}

function IconSolution(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <path d="M9.5 18.5h5" />
      <path d="M10.25 21h3.5" />
      <path d="M12 3.75a5.25 5.25 0 0 1 3.1 9.5c-.7.5-1.1 1.15-1.25 2H10.15c-.15-.85-.55-1.5-1.25-2A5.25 5.25 0 0 1 12 3.75Z" />
    </svg>
  );
}

function IconBriefcase(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <rect x="3.75" y="8" width="16.5" height="11.5" rx="2" />
      <path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8" />
      <path d="M3.75 12.5h16.5" />
    </svg>
  );
}

function IconTraining(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <path d="M3.5 9.5 12 5l8.5 4.5L12 14 3.5 9.5Z" />
      <path d="M7.5 11.6v4.1c0 .9 2 2.3 4.5 2.3s4.5-1.4 4.5-2.3v-4.1" />
      <path d="M20.5 9.5v5.2" />
    </svg>
  );
}

function IconChart(props?: SVGProps<SVGSVGElement>) {
  return (
    <svg {...iconBase(props)}>
      <path d="M4.5 19.5h15" />
      <path d="M7 16.5V11" />
      <path d="M12 16.5V7.5" />
      <path d="M17 16.5v-3" />
    </svg>
  );
}

const KPI_ICONS: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  "web-leads": IconGlobe,
  "first-response": IconReply,
  "partner-apps": IconPartners,
  "cms-drafts": IconDraft,
  "res-escalated": IconBooking,
  "solutions-approval": IconSolution,
  "b2b-due": IconBriefcase,
  "training-due": IconTraining,
};

export function KpiStrip({ items }: { items: DashKpi[] }) {
  if (!items.length) return null;

  return (
    <section className="kpi-dash-a-kpi" aria-label="สถิติภาพรวม" data-count={Math.min(items.length, 4)}>
      {items.map((item) => {
        const tone = item.value > 0 || item.tone === "sky" || item.tone === "brand" ? item.tone : "neutral";
        const className = `kpi-dash-a-kpi-card is-${tone}${item.href ? "" : " is-static"}`;
        const Icon = KPI_ICONS[item.key] || IconChart;
        const body = (
          <>
            <div className="kpi-dash-a-kpi-top">
              <span className="kpi-dash-a-kpi-label">{item.label}</span>
              <span className="kpi-dash-a-kpi-icon" aria-hidden="true">
                <Icon />
              </span>
            </div>
            <strong className="kpi-dash-a-kpi-value">{item.value}</strong>
            <span className="kpi-dash-a-kpi-note">{item.note}</span>
          </>
        );
        return item.href ? (
          <Link key={item.key} href={item.href} className={className}>
            {body}
          </Link>
        ) : (
          <div key={item.key} className={className}>
            {body}
          </div>
        );
      })}
    </section>
  );
}
