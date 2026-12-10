import Link from "next/link";
import type { ReactNode } from "react";
import {
  CrmHeadingIcon,
  type CrmHeadingIconName,
} from "@/components/crm/ui/CrmHeading";
import {
  LeadsViewTabs,
  type LeadsViewTabId,
} from "@/components/crm/leads/LeadsViewTabs";
import "./leads-a.css";

function iconForLeadsChrome(
  title: string,
  heroVariant: "default" | "pipeline" | "activities",
): CrmHeadingIconName {
  if (heroVariant === "pipeline") return "layers";
  if (heroVariant === "activities") return "history";
  if (title.includes("วันนี้") || title.includes("ติดต่อ")) return "list";
  if (title.includes("ช่องทาง")) return "megaphone";
  if (title.includes("ค้าง") || title.includes("ต้องทำต่อ")) return "inbox";
  return "inbox";
}

export function LeadsPageChrome({
  title,
  description,
  meta,
  actions,
  notice,
  heroVariant = "default",
  icon,
  viewTab,
  compact = false,
  children,
}: {
  title: string;
  description: string;
  meta?: ReactNode;
  actions?: ReactNode;
  notice?: ReactNode;
  heroVariant?: "default" | "pipeline" | "activities";
  icon?: CrmHeadingIconName;
  /** When set, shows in-page view tabs under the hero (list pages only). */
  viewTab?: LeadsViewTabId;
  /** Tighter chrome for dense list pages (ลีดทั้งหมด / มุมมองย่อย). */
  compact?: boolean;
  children: ReactNode;
}) {
  const iconName = icon || iconForLeadsChrome(title, heroVariant);
  const isList = Boolean(viewTab) || compact;

  return (
    <div className={`kpi-leads-a${isList ? " is-list-dense" : ""}`}>
      <header
        className={`kpi-leads-hero${
          heroVariant === "pipeline" ? " is-pipeline" : heroVariant === "activities" ? " is-activities" : ""
        }${isList ? " is-compact" : ""}`}
      >
        {!isList ? (
          <nav className="kpi-leads-breadcrumb" aria-label="เส้นทาง">
            <Link href="/dashboard">การขายและลูกค้า</Link>
            <span aria-hidden="true">/</span>
            <span>ลีด</span>
          </nav>
        ) : (
          <nav className="kpi-leads-breadcrumb is-compact" aria-label="เส้นทาง">
            <Link href="/dashboard">การขายและลูกค้า</Link>
            <span aria-hidden="true">/</span>
            <span>ลีด</span>
          </nav>
        )}
        <div className="kpi-leads-hero-row">
          <div className="kpi-leads-hero-copy">
            <div className="kpi-leads-hero-title-row">
              <CrmHeadingIcon name={iconName} tone="brand" size={isList ? "md" : "lg"} />
              <div>
                <h1 className="kpi-leads-title">{title}</h1>
                {isList ? (
                  meta ? <p className="kpi-leads-hero-meta">{meta}</p> : null
                ) : (
                  <>
                    <p className="kpi-leads-desc">{description}</p>
                    {meta ? <p className="kpi-leads-hero-meta">{meta}</p> : null}
                  </>
                )}
              </div>
            </div>
          </div>
          {actions ? <div className="kpi-leads-hero-actions">{actions}</div> : null}
        </div>
      </header>

      {viewTab ? <LeadsViewTabs active={viewTab} compact /> : null}

      {notice ? (
        <div className="kpi-leads-notice" role="status" aria-live="polite">
          {notice}
        </div>
      ) : null}

      {children}
    </div>
  );
}
