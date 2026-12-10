/** CMS admin navigation — real routes only. */

import type { CrmSubNavIconName } from "@/components/crm/CrmSubNavIcons";

export type CmsNavLink = {
  href: string;
  label: string;
  icon?: CrmSubNavIconName;
  children?: CmsNavLink[];
};

/** Primary Content Management links shown in the CMS subnav / rail. */
export const CMS_CONTENT_LINKS: CmsNavLink[] = [
  { href: "/dashboard/cms", label: "ภาพรวม", icon: "home" },
  { href: "/dashboard/cms/pages", label: "หน้าเว็บ", icon: "pages" },
  { href: "/dashboard/cms/insights", label: "บทความ", icon: "article" },
  { href: "/dashboard/cms/solutions", label: "บริการ", icon: "grid" },
  { href: "/dashboard/cms/menus", label: "เมนูเว็บ", icon: "menu" },
  { href: "/dashboard/cms/media", label: "คลังไฟล์", icon: "media" },
  { href: "/dashboard/cms/seo", label: "SEO", icon: "search" },
  { href: "/dashboard/cms/analytics", label: "Analytics", icon: "chart" },
];

/** Site settings that belong with CMS content (users stay under ตั้งค่าระบบ). */
export const CMS_SYSTEM_LINKS: CmsNavLink[] = [
  { href: "/dashboard/cms/globals", label: "ตั้งค่าเว็บ", icon: "settings" },
];

export const CMS_ACCOUNT_LINKS: CmsNavLink[] = [
  { href: "/dashboard/users", label: "ผู้ใช้งานและสิทธิ์", icon: "users" },
  { href: "/dashboard/cms/globals", label: "ตั้งค่าเว็บไซต์", icon: "settings" },
];

/** Solution / specialty page editors kept reachable without cluttering the primary IA. */
export const CMS_SOLUTION_LINKS: CmsNavLink[] = [
  { href: "/dashboard/cms/about-us", label: "เกี่ยวกับเรา", icon: "users" },
  { href: "/dashboard/cms/approach", label: "แนวทางของเรา", icon: "layers" },
  { href: "/dashboard/cms/contact-us", label: "ติดต่อเรา", icon: "handshake" },
  { href: "/dashboard/cms/case-studies", label: "ผลงานลูกค้า", icon: "chart" },
  { href: "/dashboard/cms/case-studies-page", label: "หน้าผลงาน", icon: "pages" },
  { href: "/dashboard/cms/client-logos", label: "โลโก้ลูกค้า", icon: "media" },
  { href: "/dashboard/cms/hotel-marketing", label: "Hotel Marketing", icon: "megaphone" },
  { href: "/dashboard/cms/revenue", label: "Revenue & Commercial", icon: "chart" },
  { href: "/dashboard/cms/reservations", label: "Reservations", icon: "calendar" },
  { href: "/dashboard/cms/b2b", label: "B2B Agent Sales", icon: "handshake" },
  { href: "/dashboard/cms/google-ads", label: "Google Ads", icon: "megaphone" },
  { href: "/dashboard/cms/meta-ads", label: "Meta Ads", icon: "megaphone" },
  { href: "/dashboard/cms/hotel-seo", label: "Hotel SEO", icon: "search" },
  { href: "/dashboard/cms/hotel-website", label: "Hotel Website", icon: "pages" },
  { href: "/dashboard/cms/hotel-direct-bookings", label: "Direct Bookings", icon: "link" },
  { href: "/dashboard/cms/independent-hotel", label: "Independent Hotel", icon: "building" },
  { href: "/dashboard/cms/hotel-systems", label: "Hotel Systems", icon: "settings" },
  { href: "/dashboard/cms/hotel-ai", label: "Hotel AI", icon: "spark" },
  { href: "/dashboard/cms/hotel-training", label: "Hotel Training", icon: "folder" },
];

export const CMS_EXTRA_LINKS: CmsNavLink[] = [
  { href: "/dashboard/cms/faqs", label: "FAQ", icon: "list" },
  { href: "/dashboard/cms/redirects", label: "Redirect", icon: "link" },
  { href: "/dashboard/cms/trash", label: "ถังขยะ", icon: "trash" },
];

/** Flat subnav model used by CrmSubNav (supports one level of children). */
export function cmsSubNavItems(): CmsNavLink[] {
  return [
    ...CMS_CONTENT_LINKS,
    ...CMS_SYSTEM_LINKS,
    {
      href: "/dashboard/cms/about-us",
      label: "หน้าโซลูชัน",
      icon: "grid",
      children: CMS_SOLUTION_LINKS,
    },
    {
      href: "/dashboard/cms/faqs",
      label: "เครื่องมือเพิ่มเติม",
      icon: "settings",
      children: CMS_EXTRA_LINKS,
    },
  ];
}

/** Compact rail labels under the single Content Management section. */
export function cmsRailLinks(): CmsNavLink[] {
  return [...CMS_CONTENT_LINKS, ...CMS_SYSTEM_LINKS];
}

export function isCmsPath(pathname: string) {
  return pathname === "/dashboard/cms" || pathname.startsWith("/dashboard/cms/");
}
