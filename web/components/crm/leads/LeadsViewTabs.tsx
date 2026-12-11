import Link from "next/link";
import { CrmSubNavIcon, type CrmSubNavIconName } from "@/components/crm/CrmSubNavIcons";

export type LeadsViewTabId = "all" | "pending" | "channel" | "manual";

const TABS: {
  id: LeadsViewTabId;
  href: string;
  label: string;
  hint: string;
  icon: CrmSubNavIconName;
}[] = [
  {
    id: "all",
    href: "/dashboard/leads",
    label: "ทั้งหมด",
    hint: "รายการลีดหลัก",
    icon: "inbox",
  },
  {
    id: "pending",
    href: "/dashboard/leads?view=pending",
    label: "งานค้าง",
    hint: "ยังปิดขายไม่ได้",
    icon: "check",
  },
  {
    id: "channel",
    href: "/dashboard/leads?view=channel",
    label: "ช่องทาง",
    hint: "แยกตามแหล่งที่ได้มา",
    icon: "megaphone",
  },
  {
    id: "manual",
    href: "/dashboard/leads?origin=manual",
    label: "คีย์เอง",
    hint: "คีย์เอง / แหล่งอื่น",
    icon: "spark",
  },
];

export function LeadsViewTabs({
  active,
  compact = false,
}: {
  active: LeadsViewTabId;
  compact?: boolean;
}) {
  return (
    <nav
      className={`kpi-leads-view-tabs${compact ? " is-compact" : ""}`}
      aria-label="มุมมองรายการลีด"
    >
      <p className="kpi-leads-view-tabs-label" id="kpi-leads-view-tabs-label">
        เลือกมุมมอง · กดเพื่อสลับรายการ
      </p>
      <div
        className="kpi-leads-view-tabs-track"
        role="list"
        aria-labelledby="kpi-leads-view-tabs-label"
      >
        {TABS.map((tab) => {
          const current = tab.id === active;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              role="listitem"
              className={`kpi-leads-view-tab${current ? " is-current" : ""}`}
              aria-current={current ? "page" : undefined}
              title={`${tab.label}: ${tab.hint}`}
            >
              <span className="kpi-leads-view-tab-icon" aria-hidden="true">
                <CrmSubNavIcon name={tab.icon} />
              </span>
              <span className="kpi-leads-view-tab-copy">
                <strong>{tab.label}</strong>
                <em>{tab.hint}</em>
              </span>
              <span className="kpi-leads-view-tab-cue" aria-hidden="true">
                {current ? "กำลังดู" : "เปิดดู"}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function resolveLeadsViewTab(input: {
  pendingView?: boolean;
  channelView?: boolean;
  origin?: string;
}): LeadsViewTabId {
  if (input.pendingView) return "pending";
  if (input.channelView) return "channel";
  if (input.origin === "manual") return "manual";
  return "all";
}
