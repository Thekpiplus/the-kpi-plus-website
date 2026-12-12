"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { CrmSubNavIcon, resolveSubNavIcon, type CrmSubNavIconName } from "@/components/crm/CrmSubNavIcons";

export type CrmSubNavItem = {
  href: string;
  label: string;
  icon?: CrmSubNavIconName;
  children?: CrmSubNavItem[];
};

function searchParam(search: string, key: string) {
  const currentQuery = search.startsWith("?") ? search.slice(1) : search;
  return new URLSearchParams(currentQuery).get(key);
}

export function isCrmSubNavCurrent(pathname: string, search: string, href: string) {
  const [path, query] = href.split("?");
  const currentQuery = search.startsWith("?") ? search.slice(1) : search;
  if (path === "/dashboard/leads") {
    const onLeadsTree =
      pathname === "/dashboard/leads" || pathname.startsWith("/dashboard/leads/");
    if (!onLeadsTree) return false;
    // Reports is its own submenu — do not highlight “ลีดทั้งหมด”.
    if (pathname.startsWith("/dashboard/leads/reports")) return false;
    // Parent tab “ลีดทั้งหมด” covers all list views (pending / channel / manual filters).
    if (!query) return true;
    const hrefParams = new URLSearchParams(query);
    const hrefOrigin = hrefParams.get("origin");
    const hrefView = hrefParams.get("view");
    const currentOrigin = searchParam(search, "origin");
    const currentView = searchParam(search, "view");
    const onPending = currentView === "pending";
    const onChannel = currentView === "channel" || currentOrigin === "web";
    if (hrefView === "pending") return onPending;
    if (hrefView === "channel" || hrefOrigin === "web") return onChannel && !onPending;
    if (hrefOrigin === "manual") return currentOrigin === "manual" && !onChannel && !onPending;
    return !currentOrigin && !onChannel && !onPending;
  }
  if (query) return pathname === path && currentQuery === query;
  if (path === "/dashboard/work") return pathname === "/dashboard/work";
  if (path === "/dashboard/users/new") return pathname === "/dashboard/users/new";
  if (path === "/dashboard/users/logs") return pathname === "/dashboard/users/logs" || pathname.startsWith("/dashboard/users/logs/");
  if (path === "/dashboard/users/roles") return pathname === "/dashboard/users/roles" || pathname.startsWith("/dashboard/users/roles/");
  if (path === "/dashboard/users") return pathname === "/dashboard/users";
  if (path === "/dashboard/cms") return pathname === "/dashboard/cms";
  if (path === "/dashboard/cms/pages") {
    return pathname === "/dashboard/cms/pages" || pathname.startsWith("/dashboard/cms/pages/");
  }
  if (path === "/dashboard/cms/menus") return pathname === "/dashboard/cms/menus" || pathname.startsWith("/dashboard/cms/menus/");
  if (path === "/dashboard/cms/seo") return pathname === "/dashboard/cms/seo" || pathname.startsWith("/dashboard/cms/seo/");
  if (path === "/dashboard/partners") return pathname === "/dashboard/partners";
  if (path === "/dashboard/b2b") return pathname === "/dashboard/b2b";
  if (path === "/dashboard/ads") return pathname === "/dashboard/ads";
  if (path === "/dashboard/meta") return pathname === "/dashboard/meta";
  if (path === "/dashboard/seo") return pathname === "/dashboard/seo";
  if (path === "/dashboard/website") return pathname === "/dashboard/website";
  if (path === "/dashboard/conversion") return pathname === "/dashboard/conversion";
  if (path === "/dashboard/management") return pathname === "/dashboard/management";
  if (path === "/dashboard/systems") return pathname === "/dashboard/systems";
  if (path === "/dashboard/hotel-ai") return pathname === "/dashboard/hotel-ai";
  if (path === "/dashboard/training") return pathname === "/dashboard/training";
  if (path === "/dashboard/training/departments") return pathname === "/dashboard/training/departments";
  if (path === "/dashboard/hotel-marketing") return pathname === "/dashboard/hotel-marketing";
  if (path === "/dashboard/hotel-marketing/departments") return pathname === "/dashboard/hotel-marketing/departments";
  if (path === "/dashboard/hotel-ai/departments") return pathname === "/dashboard/hotel-ai/departments";
  if (path === "/dashboard/solutions") return pathname === "/dashboard/solutions";
  if (path === "/dashboard/solutions/departments") return pathname === "/dashboard/solutions/departments";
  return pathname === path || pathname.startsWith(`${path}/`);
}

function groupHasCurrent(pathname: string, search: string, item: CrmSubNavItem) {
  if (isCrmSubNavCurrent(pathname, search, item.href)) return true;
  return Boolean(item.children?.some((child) => isCrmSubNavCurrent(pathname, search, child.href)));
}

function iconNameFor(item: CrmSubNavItem): CrmSubNavIconName {
  return item.icon ?? resolveSubNavIcon(item.href, item.label);
}

function SubNavLink({
  href,
  label,
  icon,
  current,
  nested = false,
}: {
  href: string;
  label: string;
  icon: CrmSubNavIconName;
  current: boolean;
  nested?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`crm-subnav-link${nested ? " is-nested" : ""}${current ? " is-current" : ""}`}
      aria-current={current ? "page" : undefined}
      title={label}
    >
      <span className="crm-subnav-link-icon" aria-hidden="true">
        <CrmSubNavIcon name={icon} />
      </span>
      <span className="crm-subnav-link-text">{label}</span>
    </Link>
  );
}

export function CrmSubNav({
  moduleLabel,
  items,
  pathname,
  search,
  showModuleLabel = true,
  variant = "default",
  trailing = null,
}: {
  moduleLabel: string;
  items: CrmSubNavItem[];
  pathname: string;
  search: string;
  /** When false, hides the “โมดูล / …” context line above the links. */
  showModuleLabel?: boolean;
  variant?: "default" | "segmented";
  trailing?: ReactNode;
}) {
  const baseId = useId();
  const [openHref, setOpenHref] = useState<string | null>(null);

  const activeGroupHref = useMemo(() => {
    for (const item of items) {
      if (!item.children?.length) continue;
      if (groupHasCurrent(pathname, search, item)) return item.href;
    }
    return null;
  }, [items, pathname, search]);

  useEffect(() => {
    if (activeGroupHref) setOpenHref(activeGroupHref);
  }, [activeGroupHref]);

  const openGroup = items.find((item) => item.href === openHref && item.children?.length) ?? null;
  const openChildren = openGroup?.children ?? [];
  const childrenId = openGroup ? `${baseId}-${openGroup.href.replace(/[^a-z0-9]+/gi, "-")}` : undefined;

  return (
    <div
      className={`crm-app-sub${showModuleLabel ? "" : " is-links-only"}${
        variant === "segmented" ? " is-segmented" : ""
      }${trailing ? " has-trailing" : ""}`.trim()}
    >
      {showModuleLabel ? (
        <div className="crm-app-sub-context">
          <p className="crm-app-sub-kicker">เมนูย่อย</p>
          <p className="crm-app-sub-title">{moduleLabel}</p>
        </div>
      ) : null}
      <nav className="crm-app-sub-nav" aria-label={`เมนูย่อยของ ${moduleLabel}`}>
        <div className="crm-app-sub-row">
          <div className={`crm-app-sub-links${variant === "segmented" ? " is-segmented" : ""}`} role="list">
            {items.map((item) => {
              const children = item.children;
              const icon = iconNameFor(item);
              if (!children?.length) {
                return (
                  <span key={item.href} className="crm-subnav-item" role="listitem">
                    <SubNavLink
                      href={item.href}
                      label={item.label}
                      icon={icon}
                      current={isCrmSubNavCurrent(pathname, search, item.href)}
                    />
                  </span>
                );
              }

              const groupOpen = openHref === item.href;
              const parentCurrent = isCrmSubNavCurrent(pathname, search, item.href);
              const childCurrent = children.some((child) => isCrmSubNavCurrent(pathname, search, child.href));

              return (
                <span
                  key={item.href}
                  className={`crm-subnav-group${groupOpen ? " is-open" : ""}${childCurrent ? " has-current" : ""}`}
                  role="listitem"
                >
                  <SubNavLink href={item.href} label={item.label} icon={icon} current={parentCurrent && !childCurrent} />
                  <button
                    type="button"
                    className={`crm-subnav-toggle${groupOpen ? " is-open" : ""}`}
                    aria-expanded={groupOpen}
                    aria-controls={childrenId}
                    aria-label={`${groupOpen ? "ย่อ" : "ขยาย"} ${item.label}`}
                    onClick={() => setOpenHref((prev) => (prev === item.href ? null : item.href))}
                  >
                    <span className="crm-subnav-toggle-count">{children.length}</span>
                    <span className={`crm-subnav-toggle-chevron${groupOpen ? " is-open" : ""}`} aria-hidden="true">
                      <CrmSubNavIcon name="chevron" />
                    </span>
                  </button>
                </span>
              );
            })}
          </div>
          {trailing ? <div className="crm-app-sub-trailing">{trailing}</div> : null}
        </div>

        {openGroup && openChildren.length ? (
          <div className="crm-app-sub-children-panel" id={childrenId}>
            <p className="crm-app-sub-children-label">{openGroup.label}</p>
            <div className="crm-app-sub-children-links" role="list">
              {openChildren.map((child) => (
                <span key={child.href} className="crm-subnav-item" role="listitem">
                  <SubNavLink
                    href={child.href}
                    label={child.label}
                    icon={iconNameFor(child)}
                    current={isCrmSubNavCurrent(pathname, search, child.href)}
                    nested
                  />
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </nav>
    </div>
  );
}
