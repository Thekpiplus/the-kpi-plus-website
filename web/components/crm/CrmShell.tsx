"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { logoutAction } from "@/lib/crm/actions";
import { ADMIN_MODULES, MODULE_PATH, type AdminModule } from "@/lib/crm/modules";
import { cmsRailLinks, cmsSubNavItems, isCmsPath } from "@/lib/cms/nav";
import { CrmThemeToggle } from "@/components/crm/CrmThemeToggle";
import { CrmSubNav, type CrmSubNavItem } from "@/components/crm/CrmSubNav";
import { NewLeadModalProvider, NewLeadOpenButton } from "@/components/crm/ui/NewLeadModal";
import { NewPartnerModalProvider } from "@/components/crm/ui/NewPartnerModal";
import { ProfileMenu } from "@/components/crm/ui/ProfileMenu";
import { CrmSmoothScroll } from "@/components/crm/CrmSmoothScroll";

type Workspace = "home" | AdminModule;
type NavKey = "home" | AdminModule | "settings";
type ContextLink = CrmSubNavItem;

const leadLinks: ContextLink[] = [
  { href: "/dashboard/work", label: "งานวันนี้", icon: "list" },
  { href: "/dashboard/pipeline", label: "ขั้นขาย", icon: "layers" },
  { href: "/dashboard/leads", label: "ลีดทั้งหมด", icon: "inbox" },
  { href: "/dashboard/activities", label: "กิจกรรม", icon: "calendar" },
  { href: "/dashboard/leads/reports", label: "รายงาน", icon: "chart" },
];

const partnerLinks: ContextLink[] = [
  { href: "/dashboard/partners", label: "คิวงาน" },
  { href: "/dashboard/partners/list", label: "อนุมัติพาร์ตเนอร์" },
  { href: "/dashboard/partners/referrals", label: "แนะนำลูกค้า" },
  { href: "/dashboard/partners/commissions", label: "ค่าคอมมิชชัน" },
  { href: "/dashboard/partners/payouts", label: "การจ่ายเงิน" },
  { href: "/dashboard/partners/settings", label: "กติกา" },
];

const reservationLinks: ContextLink[] = [
  { href: "/dashboard/reservations", label: "คิวงาน" },
  { href: "/dashboard/reservations?status=new", label: "ใหม่" },
  { href: "/dashboard/reservations?status=in_progress", label: "กำลังดำเนินการ" },
  { href: "/dashboard/reservations?status=escalated", label: "เร่งด่วน" },
];

const userLinks: ContextLink[] = [
  { href: "/dashboard/users", label: "รายชื่อผู้ใช้" },
  { href: "/dashboard/users/logs", label: "บันทึกการเข้าใช้" },
  { href: "/dashboard/users/roles", label: "บทบาทและสิทธิ์" },
];

const b2bLinks: ContextLink[] = [
  { href: "/dashboard/b2b", label: "Partner Pipeline" },
  { href: "/dashboard/b2b/directory", label: "Partner Directory" },
  { href: "/dashboard/b2b/rates", label: "Rate & Commission" },
  { href: "/dashboard/b2b/materials", label: "Sales Materials" },
  { href: "/dashboard/b2b/activities", label: "Activities / Follow-up" },
  { href: "/dashboard/b2b/bookings", label: "Booking Outcomes" },
  { href: "/dashboard/b2b/reports", label: "Reports / KPI" },
  { href: "/dashboard/b2b/settings", label: "Settings" },
];

const adsLinks: ContextLink[] = [
  { href: "/dashboard/ads", label: "Campaigns" },
  { href: "/dashboard/ads/search", label: "Search Ads" },
  { href: "/dashboard/ads/hotel", label: "Hotel Ads" },
  { href: "/dashboard/ads/free-links", label: "Free Booking Links" },
  { href: "/dashboard/ads/landing-pages", label: "Landing Pages" },
  { href: "/dashboard/ads/tracking", label: "Tracking & Conversions" },
  { href: "/dashboard/ads/optimization", label: "Optimization Log" },
  { href: "/dashboard/ads/reports", label: "Reports / KPI" },
  { href: "/dashboard/ads/approvals", label: "Approvals" },
  { href: "/dashboard/ads/settings", label: "Settings" },
];

const metaLinks: ContextLink[] = [
  { href: "/dashboard/meta", label: "Campaigns" },
  { href: "/dashboard/meta/audiences", label: "Audiences" },
  { href: "/dashboard/meta/creative-matrix", label: "Creative Matrix" },
  { href: "/dashboard/meta/ads", label: "Meta Ads" },
  { href: "/dashboard/meta/landing-pages", label: "Landing Pages" },
  { href: "/dashboard/meta/tracking", label: "Tracking & Conversions" },
  { href: "/dashboard/meta/remarketing", label: "Remarketing" },
  { href: "/dashboard/meta/optimization", label: "Optimization Log" },
  { href: "/dashboard/meta/reports", label: "Reports / KPI" },
  { href: "/dashboard/meta/approvals", label: "Approvals" },
  { href: "/dashboard/meta/settings", label: "Settings" },
];

const conversionLinks: ContextLink[] = [
  { href: "/dashboard/conversion", label: "Direct Booking Projects" },
  { href: "/dashboard/conversion/review", label: "Website Review" },
  { href: "/dashboard/conversion/room", label: "Room and Offer Information" },
  { href: "/dashboard/conversion/friction", label: "Conversion Friction" },
  { href: "/dashboard/conversion/booking", label: "Booking Engine" },
  { href: "/dashboard/conversion/mobile", label: "Mobile UX" },
  { href: "/dashboard/conversion/tracking", label: "Tracking and Analytics" },
  { href: "/dashboard/conversion/experiments", label: "Experiments / Changes" },
  { href: "/dashboard/conversion/reports", label: "Reports / KPI" },
  { href: "/dashboard/conversion/approvals", label: "Approvals" },
  { href: "/dashboard/conversion/handover", label: "Handover and Ownership" },
  { href: "/dashboard/conversion/settings", label: "Settings" },
];

const systemsLinks: ContextLink[] = [
  { href: "/dashboard/systems", label: "Overview" },
  { href: "/dashboard/systems/properties", label: "Properties" },
  { href: "/dashboard/systems/inventory", label: "System Inventory" },
  { href: "/dashboard/systems/architecture", label: "Architecture and Data Flow" },
  { href: "/dashboard/systems/mapping", label: "Data Mapping" },
  { href: "/dashboard/systems/readiness", label: "Integration Readiness" },
  { href: "/dashboard/systems/configuration", label: "Configuration" },
  { href: "/dashboard/systems/testing", label: "Testing and QA" },
  { href: "/dashboard/systems/issues", label: "Error and Issue Log" },
  { href: "/dashboard/systems/distribution", label: "Booking Engine / Distribution" },
  { href: "/dashboard/systems/analytics", label: "Analytics and Reporting" },
  { href: "/dashboard/systems/handover", label: "Handover and Ownership" },
  { href: "/dashboard/systems/approvals", label: "Approvals" },
  { href: "/dashboard/systems/kpi", label: "Reports / KPI" },
  { href: "/dashboard/systems/settings", label: "Settings" },
];

const hotelAiLinks: ContextLink[] = [
  { href: "/dashboard/hotel-ai", label: "Overview" },
  { href: "/dashboard/hotel-ai/inventory", label: "Workflow Inventory" },
  { href: "/dashboard/hotel-ai/backlog", label: "Automation Backlog" },
  { href: "/dashboard/hotel-ai/pilots", label: "Pilot Projects" },
  { href: "/dashboard/hotel-ai/use-cases", label: "Use Cases" },
  { href: "/dashboard/hotel-ai/data-access", label: "Data & Access" },
  { href: "/dashboard/hotel-ai/approvals", label: "Approvals" },
  { href: "/dashboard/hotel-ai/tests", label: "Test Cases" },
  { href: "/dashboard/hotel-ai/issues", label: "Issue Log" },
  { href: "/dashboard/hotel-ai/metrics", label: "Pilot Metrics" },
  { href: "/dashboard/hotel-ai/handover", label: "Handover / SOP" },
  {
    href: "/dashboard/hotel-ai/departments",
    label: "Departments",
    children: [
      { href: "/dashboard/hotel-ai/departments/reservations", label: "Reservations" },
      { href: "/dashboard/hotel-ai/departments/revenue", label: "Revenue" },
      { href: "/dashboard/hotel-ai/departments/distribution", label: "Distribution" },
      { href: "/dashboard/hotel-ai/departments/marketing", label: "Marketing" },
      { href: "/dashboard/hotel-ai/departments/operations", label: "Operations" },
      { href: "/dashboard/hotel-ai/departments/sales", label: "Sales" },
      { href: "/dashboard/hotel-ai/departments/management", label: "Management" },
      { href: "/dashboard/hotel-ai/departments/it-data", label: "IT / Data" },
    ],
  },
  { href: "/dashboard/hotel-ai/audit", label: "Audit History" },
  { href: "/dashboard/hotel-ai/settings", label: "Settings" },
];

const trainingLinks: ContextLink[] = [
  { href: "/dashboard/training", label: "Overview" },
  { href: "/dashboard/training/requests", label: "Requests" },
  { href: "/dashboard/training/calendar", label: "Calendar" },
  { href: "/dashboard/training/programs", label: "Programs" },
  { href: "/dashboard/training/groups", label: "Learner Groups" },
  { href: "/dashboard/training/needs", label: "Needs Assessment" },
  { href: "/dashboard/training/materials", label: "Materials" },
  { href: "/dashboard/training/sessions", label: "Sessions" },
  { href: "/dashboard/training/assessment", label: "Assessment" },
  { href: "/dashboard/training/follow-up", label: "Follow-up" },
  { href: "/dashboard/training/trainers", label: "Trainers" },
  {
    href: "/dashboard/training/departments",
    label: "Departments",
    children: [
      { href: "/dashboard/training/departments/reservations", label: "Reservations" },
      { href: "/dashboard/training/departments/revenue", label: "Revenue" },
      { href: "/dashboard/training/departments/distribution", label: "Distribution" },
      { href: "/dashboard/training/departments/marketing", label: "Marketing" },
      { href: "/dashboard/training/departments/operations", label: "Operations" },
      { href: "/dashboard/training/departments/sales", label: "Sales" },
      { href: "/dashboard/training/departments/management", label: "Management" },
      { href: "/dashboard/training/departments/hr-ld", label: "HR / L&D" },
      { href: "/dashboard/training/departments/it-data", label: "IT / Data" },
    ],
  },
  { href: "/dashboard/training/feedback", label: "Feedback" },
  { href: "/dashboard/training/reports", label: "Reports / KPI" },
  { href: "/dashboard/training/approvals", label: "Approvals" },
  { href: "/dashboard/training/audit", label: "Audit History" },
  { href: "/dashboard/training/settings", label: "Settings" },
];

const hotelMarketingLinks: ContextLink[] = [
  { href: "/dashboard/hotel-marketing", label: "Overview" },
  { href: "/dashboard/hotel-marketing/editorial-calendar", label: "Editorial Calendar" },
  { href: "/dashboard/hotel-marketing/backlog", label: "Article Backlog" },
  { href: "/dashboard/hotel-marketing/drafts", label: "Drafts" },
  { href: "/dashboard/hotel-marketing/seo-briefs", label: "SEO Briefs" },
  { href: "/dashboard/hotel-marketing/campaigns", label: "Campaigns" },
  { href: "/dashboard/hotel-marketing/channels", label: "Channels" },
  { href: "/dashboard/hotel-marketing/metrics", label: "Metrics" },
  { href: "/dashboard/hotel-marketing/assets", label: "Assets" },
  { href: "/dashboard/hotel-marketing/approvals", label: "Approvals" },
  { href: "/dashboard/hotel-marketing/related-links", label: "Related Links" },
  { href: "/dashboard/hotel-marketing/translation", label: "Translation" },
  { href: "/dashboard/hotel-marketing/reports", label: "Reports" },
  {
    href: "/dashboard/hotel-marketing/departments",
    label: "Departments",
    children: [
      { href: "/dashboard/hotel-marketing/departments/marketing-content", label: "Marketing / Content" },
      { href: "/dashboard/hotel-marketing/departments/revenue", label: "Revenue" },
      { href: "/dashboard/hotel-marketing/departments/distribution", label: "Distribution" },
      { href: "/dashboard/hotel-marketing/departments/sales", label: "Sales" },
      { href: "/dashboard/hotel-marketing/departments/reservations", label: "Reservations" },
      { href: "/dashboard/hotel-marketing/departments/operations", label: "Operations" },
      { href: "/dashboard/hotel-marketing/departments/management", label: "Management" },
      { href: "/dashboard/hotel-marketing/departments/it-data", label: "IT / Data" },
    ],
  },
  { href: "/dashboard/hotel-marketing/audit", label: "Audit History" },
  { href: "/dashboard/hotel-marketing/settings", label: "Settings" },
];

const solutionsLinks: ContextLink[] = [
  { href: "/dashboard/solutions", label: "Overview" },
  { href: "/dashboard/solutions/catalog", label: "Service Catalog" },
  { href: "/dashboard/solutions/categories", label: "Service Categories" },
  { href: "/dashboard/solutions/relationships", label: "Service Relationships" },
  { href: "/dashboard/solutions/preview", label: "Public Page Preview" },
  { href: "/dashboard/solutions/inquiries", label: "Inquiry Queue" },
  { href: "/dashboard/solutions/proof", label: "Case Studies / Proof" },
  { href: "/dashboard/solutions/assets", label: "Asset and Permission Review" },
  { href: "/dashboard/solutions/translations", label: "Translation Review" },
  { href: "/dashboard/solutions/seo", label: "SEO / Page Metadata" },
  { href: "/dashboard/solutions/approvals", label: "Approvals" },
  { href: "/dashboard/solutions/audit", label: "Activity / Audit Log" },
  { href: "/dashboard/solutions/settings", label: "Settings" },
  {
    href: "/dashboard/solutions/departments",
    label: "Departments",
    children: [
      { href: "/dashboard/solutions/departments/revenue", label: "Revenue" },
      { href: "/dashboard/solutions/departments/marketing", label: "Marketing" },
      { href: "/dashboard/solutions/departments/distribution", label: "Distribution" },
      { href: "/dashboard/solutions/departments/reservations", label: "Reservations" },
      { href: "/dashboard/solutions/departments/sales", label: "Sales" },
      { href: "/dashboard/solutions/departments/operations", label: "Operations" },
      { href: "/dashboard/solutions/departments/systems-it-data", label: "Systems / IT" },
      { href: "/dashboard/solutions/departments/training-hr-ld", label: "Training / HR" },
      { href: "/dashboard/solutions/departments/management", label: "Management" },
    ],
  },
];

const managementLinks: ContextLink[] = [
  { href: "/dashboard/management", label: "Overview" },
  { href: "/dashboard/management/properties", label: "Properties" },
  { href: "/dashboard/management/assessment", label: "Hotel Assessments" },
  { href: "/dashboard/management/plan", label: "Operating Plans" },
  { href: "/dashboard/management/commercial", label: "Commercial / Revenue" },
  { href: "/dashboard/management/marketing", label: "Marketing" },
  { href: "/dashboard/management/distribution", label: "Distribution" },
  { href: "/dashboard/management/operations", label: "Operations" },
  { href: "/dashboard/management/guest", label: "Guest Experience" },
  { href: "/dashboard/management/people", label: "People and Roles" },
  { href: "/dashboard/management/meetings", label: "Meetings / Cadence" },
  { href: "/dashboard/management/kpi", label: "KPI and Reports" },
  { href: "/dashboard/management/actions", label: "Action Log" },
  { href: "/dashboard/management/approvals", label: "Approvals" },
  { href: "/dashboard/management/handover", label: "Handover and Ownership" },
  { href: "/dashboard/management/settings", label: "Settings" },
];

const websiteLinks: ContextLink[] = [
  { href: "/dashboard/website", label: "Website Projects" },
  { href: "/dashboard/website/discovery", label: "Discovery and Content" },
  { href: "/dashboard/website/ux", label: "UX / Mobile" },
  { href: "/dashboard/website/cms", label: "CMS and Technology" },
  { href: "/dashboard/website/booking", label: "Booking Engine" },
  { href: "/dashboard/website/tracking", label: "Tracking and Analytics" },
  { href: "/dashboard/website/seo", label: "SEO and Search" },
  { href: "/dashboard/website/qa", label: "QA and Handover" },
  { href: "/dashboard/website/reports", label: "Reports / KPI" },
  { href: "/dashboard/website/approvals", label: "Approvals" },
  { href: "/dashboard/website/settings", label: "Settings" },
];

const seoLinks: ContextLink[] = [
  { href: "/dashboard/seo", label: "Search Visibility" },
  { href: "/dashboard/seo/website", label: "Website / SEO" },
  { href: "/dashboard/seo/gbp", label: "Google Business Profile" },
  { href: "/dashboard/seo/maps", label: "Maps / Local Listings" },
  { href: "/dashboard/seo/aeo", label: "AI Search / AEO" },
  { href: "/dashboard/seo/reviews", label: "Reviews and Questions" },
  { href: "/dashboard/seo/contact", label: "Contact / Booking Paths" },
  { href: "/dashboard/seo/audit", label: "Audit Actions" },
  { href: "/dashboard/seo/reports", label: "Reports / KPI" },
  { href: "/dashboard/seo/sources", label: "Sources and Approvals" },
  { href: "/dashboard/seo/settings", label: "Settings" },
];

const cmsLinks: ContextLink[] = cmsSubNavItems();

/** Short module titles — shared by rail and subnav chrome. */
const SUBNAV_MODULE_LABEL: Record<Exclude<Workspace, "home">, string> = {
  leads: "ลีด",
  partners: "พาร์ตเนอร์",
  reservations: "จอง",
  b2b: "B2B",
  ads: "Google Ads",
  meta: "Meta Ads",
  seo: "Local Search",
  website: "เว็บไซต์",
  conversion: "Direct Booking",
  management: "Hotel Mgmt",
  systems: "Hotel Systems",
  hotel_ai: "Hotel AI",
  training: "Training",
  hotel_marketing: "Marketing",
  solutions: "Solutions",
  users: "ผู้ใช้",
  cms: "CMS",
};

const contextByWorkspace: Record<Exclude<Workspace, "home">, ContextLink[]> = {
  leads: leadLinks,
  partners: partnerLinks,
  reservations: reservationLinks,
  b2b: b2bLinks,
  ads: adsLinks,
  meta: metaLinks,
  seo: seoLinks,
  website: websiteLinks,
  conversion: conversionLinks,
  management: managementLinks,
  systems: systemsLinks,
  hotel_ai: hotelAiLinks,
  training: trainingLinks,
  hotel_marketing: hotelMarketingLinks,
  solutions: solutionsLinks,
  users: userLinks,
  cms: cmsLinks,
};

const NAV_LABEL: Record<NavKey, string> = {
  home: "หน้าหลัก",
  leads: SUBNAV_MODULE_LABEL.leads,
  partners: SUBNAV_MODULE_LABEL.partners,
  reservations: SUBNAV_MODULE_LABEL.reservations,
  b2b: SUBNAV_MODULE_LABEL.b2b,
  ads: SUBNAV_MODULE_LABEL.ads,
  meta: SUBNAV_MODULE_LABEL.meta,
  seo: SUBNAV_MODULE_LABEL.seo,
  website: SUBNAV_MODULE_LABEL.website,
  conversion: SUBNAV_MODULE_LABEL.conversion,
  management: SUBNAV_MODULE_LABEL.management,
  systems: SUBNAV_MODULE_LABEL.systems,
  hotel_ai: SUBNAV_MODULE_LABEL.hotel_ai,
  training: SUBNAV_MODULE_LABEL.training,
  hotel_marketing: SUBNAV_MODULE_LABEL.hotel_marketing,
  solutions: SUBNAV_MODULE_LABEL.solutions,
  users: SUBNAV_MODULE_LABEL.users,
  cms: SUBNAV_MODULE_LABEL.cms,
  settings: "ตั้งค่า",
};

/** Sidebar groups — only existing routes/modules; no invented menu items. */
type NavSectionId = "sales" | "hotel" | "marketing" | "content" | "system";

const SECTION_SHORT: Record<NavSectionId, string> = {
  sales: "ขาย",
  hotel: "โรงแรม",
  marketing: "การตลาด",
  content: "คอนเทนต์",
  system: "ระบบ",
};

const NAV_SECTIONS: { id: NavSectionId; label: string; items: NavKey[] }[] = [
  { id: "sales", label: "การขายและลูกค้า", items: ["leads", "partners", "b2b"] },
  {
    id: "hotel",
    label: "การจองและโรงแรม",
    items: ["reservations", "conversion", "management", "training", "systems", "hotel_ai"],
  },
  {
    id: "marketing",
    label: "การตลาดและช่องทางออนไลน์",
    items: ["ads", "meta", "seo", "website", "hotel_marketing"],
  },
  { id: "content", label: "Content Management", items: ["cms", "solutions"] },
  { id: "system", label: "ตั้งค่าระบบ", items: ["users", "settings"] },
];

const SECTION_STORAGE_KEY = "crm-rail-sections";

function sectionIdForNavKey(key: NavKey): NavSectionId | null {
  for (const section of NAV_SECTIONS) {
    if (section.items.includes(key)) return section.id;
  }
  return null;
}

function navHref(key: NavKey) {
  if (key === "home") return "/dashboard";
  if (key === "settings") return "/dashboard/settings";
  return MODULE_PATH[key];
}

function userInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "KP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function IconHome() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

function IconLeads() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="16" cy="9" r="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4.5 18c.5-2.4 2.5-3.8 4.5-3.8s4 1.4 4.5 3.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M13.5 17.5c.4-1.6 1.7-2.6 3.2-2.6 1.1 0 2 .5 2.6 1.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconPartners() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8 13.5c-1.8-.2-3.5.7-4.2 2.2M16 13.5c1.8-.2 3.5.7 4.2 2.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="8" cy="9" r="2.2" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="16" cy="9" r="2.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M9.2 14.2c1 .9 2.1 1.3 2.8 1.3s1.8-.4 2.8-1.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="2.6" stroke="currentColor" strokeWidth="1.7" />
      <path d="M6.5 18.5c.7-2.8 2.8-4.2 5.5-4.2s4.8 1.4 5.5 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconReservations() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 5.5h12A1.5 1.5 0 0 1 19.5 7v12A1.5 1.5 0 0 1 18 20.5H6A1.5 1.5 0 0 1 4.5 19V7A1.5 1.5 0 0 1 6 5.5Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 3.5v4M16 3.5v4M8 12h8M8 15.5h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconB2b() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 8.5h14v11H5V8.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M8 8.5V6.8A4 4 0 0 1 12 4a4 4 0 0 1 4 2.8v1.7M9 13h6M9 16.5h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconSeo() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21s6.5-5.2 6.5-10.2A6.5 6.5 0 0 0 12 4.3 6.5 6.5 0 0 0 5.5 10.8C5.5 15.8 12 21 12 21Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="12" cy="10.8" r="2.1" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function IconCms() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 4.5h7l3 3V19a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M14 4.5V8h3.5M9 12h6M9 15.5h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 4.5v1.4M12 18.1v1.4M4.5 12h1.4M18.1 12h1.4M6.4 6.4l1 1M16.6 16.6l1 1M17.6 6.4l-1 1M7.4 16.6l-1 1"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconChevron() {
  return (
    <svg className="crm-rail-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconHeadset() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 13V11a7 7 0 0 1 14 0v2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M5 13v3.5A1.5 1.5 0 0 0 6.5 18H8v-5H5Zm14 0v3.5A1.5 1.5 0 0 1 17.5 18H16v-5h3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

function IconExternal() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M10 6H6.5A1.5 1.5 0 0 0 5 7.5v10A1.5 1.5 0 0 0 6.5 19h10a1.5 1.5 0 0 0 1.5-1.5V14M14 5h5v5M12 12 19 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconAds() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 18.5 10.2 5.5h3.6L19 18.5M8.2 14.2h7.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconMeta() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 14.5c1.8-4.2 3.6-6.5 5.5-6.5 1.5 0 2.4 1.2 3.5 3.2 1.1 2 2.1 3.3 3.5 3.3 1.9 0 3.7-2.3 5.5-6.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconSystems() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.5" y="4.5" width="6.2" height="6.2" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
      <rect x="13.3" y="4.5" width="6.2" height="6.2" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
      <rect x="4.5" y="13.3" width="6.2" height="6.2" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
      <rect x="13.3" y="13.3" width="6.2" height="6.2" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function IconHotel() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 19.5V8.2L12 4.5l7.5 3.7v11.3" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 19.5v-5h6v5M9.5 10.5h.1M12 10.5h.1M14.5 10.5h.1M9.5 13h.1M12 13h.1M14.5 13h.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconWebsite() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4.5 12h15M12 4.5c2.2 2.3 3.3 4.8 3.3 7.5S14.2 17.2 12 19.5C9.8 17.2 8.7 14.7 8.7 12S9.8 6.8 12 4.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

function IconAi() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4.5v2.2M12 17.3v2.2M4.5 12h2.2M17.3 12h2.2M7 7l1.5 1.5M15.5 15.5 17 17M17 7l-1.5 1.5M8.5 15.5 7 17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function IconBooking() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 4.5h10A1.5 1.5 0 0 1 18.5 6v13.2L12 16.2l-6.5 3V6A1.5 1.5 0 0 1 7 4.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9.2 10.2 11 12l3.8-3.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconTraining() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 9.5 12 5.5l7.5 4-7.5 4-7.5-4Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M7.5 11.2v4.3c0 .8 2 2.5 4.5 2.5s4.5-1.7 4.5-2.5v-4.3M19.5 9.8v5.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconMegaphone() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 14.5v-5l12-3.5v12l-12-3.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9.5 14.8V18a1.5 1.5 0 0 0 1.7 1.5c.9-.1 1.8-.8 2.3-1.7M16.5 8.2v7.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconSolutions() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9.5 4.5h5v3.2l2.2 2.1H19.5v5h-2.8l-2.2 2.2v2.7h-5v-2.7L7.3 14.8H4.5v-5h2.8L9.5 7.7V4.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

const NAV_ICON: Record<NavKey, () => ReactNode> = {
  home: IconHome,
  leads: IconLeads,
  partners: IconPartners,
  reservations: IconReservations,
  b2b: IconB2b,
  ads: IconAds,
  meta: IconMeta,
  seo: IconSeo,
  website: IconWebsite,
  conversion: IconBooking,
  management: IconHotel,
  systems: IconSystems,
  hotel_ai: IconAi,
  training: IconTraining,
  hotel_marketing: IconMegaphone,
  solutions: IconSolutions,
  users: IconUsers,
  cms: IconCms,
  settings: IconSettings,
};

/** Fallback order for mobile/tablet bottom bar — filtered by permissions, max 4 + More. */
const BOTTOM_NAV_PRIORITY: NavKey[] = [
  "home",
  "leads",
  "partners",
  "reservations",
  "cms",
  "ads",
  "meta",
  "seo",
  "users",
  "b2b",
  "conversion",
  "systems",
];

const BOTTOM_RECENTS_KEY = "crm-bottom-nav-recents";

function readBottomRecents(): NavKey[] {
  try {
    const raw = window.localStorage.getItem(BOTTOM_RECENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is NavKey => typeof item === "string" && item in NAV_LABEL);
  } catch {
    return [];
  }
}

function pushBottomRecent(key: NavKey) {
  if (key === "home" || key === "settings") return;
  try {
    const next = [key, ...readBottomRecents().filter((item) => item !== key)].slice(0, 8);
    window.localStorage.setItem(BOTTOM_RECENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function pickBottomNavKeys(allowedSet: Set<NavKey>, current: NavKey, recents: NavKey[]): NavKey[] {
  const slots: NavKey[] = [];
  const tryAdd = (key: NavKey) => {
    if (slots.length >= 4) return;
    if (!allowedSet.has(key)) return;
    if (slots.includes(key)) return;
    slots.push(key);
  };

  tryAdd("home");
  if (current !== "home" && current !== "settings") tryAdd(current);
  for (const key of recents) tryAdd(key);
  for (const key of BOTTOM_NAV_PRIORITY) tryAdd(key);
  for (const key of allowedSet) tryAdd(key);
  return slots;
}

const BOTTOM_NAV_SHORT: Record<NavKey, string> = {
  home: "หน้าหลัก",
  leads: "ลีด",
  partners: "พาร์ตเนอร์",
  reservations: "จอง",
  b2b: "B2B",
  ads: "Ads",
  meta: "Meta",
  seo: "SEO",
  website: "เว็บ",
  conversion: "Booking",
  management: "โรงแรม",
  systems: "ระบบ",
  hotel_ai: "AI",
  training: "เทรน",
  hotel_marketing: "มาร์เก็ต",
  solutions: "โซลูชัน",
  users: "ผู้ใช้",
  cms: "CMS",
  settings: "ตั้งค่า",
};

function IconMore() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 7h14M5 12h14M5 17h14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function workspaceOf(pathname: string): Workspace {
  if (pathname.startsWith("/dashboard/cms")) return "cms";
  if (pathname.startsWith("/dashboard/users")) return "users";
  if (pathname.startsWith("/dashboard/partners")) return "partners";
  if (pathname.startsWith("/dashboard/reservations")) return "reservations";
  if (pathname.startsWith("/dashboard/b2b")) return "b2b";
  if (pathname.startsWith("/dashboard/ads")) return "ads";
  if (pathname.startsWith("/dashboard/meta")) return "meta";
  if (pathname.startsWith("/dashboard/seo")) return "seo";
  if (pathname.startsWith("/dashboard/website")) return "website";
  if (pathname.startsWith("/dashboard/conversion")) return "conversion";
  if (pathname.startsWith("/dashboard/management")) return "management";
  if (pathname.startsWith("/dashboard/systems")) return "systems";
  if (pathname.startsWith("/dashboard/hotel-ai")) return "hotel_ai";
  if (pathname.startsWith("/dashboard/training")) return "training";
  if (pathname.startsWith("/dashboard/hotel-marketing")) return "hotel_marketing";
  if (pathname.startsWith("/dashboard/solutions")) return "solutions";
  if (
    pathname.startsWith("/dashboard/work") ||
    pathname.startsWith("/dashboard/pipeline") ||
    pathname.startsWith("/dashboard/leads") ||
    pathname.startsWith("/dashboard/activities")
  ) {
    return "leads";
  }
  return "home";
}

function RailLink({
  href,
  navKey,
  current,
  nested = false,
  onNavigate,
}: {
  href: string;
  navKey: NavKey;
  current: boolean;
  nested?: boolean;
  onNavigate?: () => void;
}) {
  const Icon = NAV_ICON[navKey];
  const label = NAV_LABEL[navKey];
  return (
    <Link
      href={href}
      className={`crm-rail-link${nested ? " is-nested" : ""}${current ? " is-active" : ""}`}
      aria-current={current ? "page" : undefined}
      aria-label={label}
      title={label}
      onClick={onNavigate}
    >
      <span className="crm-rail-ico" aria-hidden="true">
        <Icon />
      </span>
      <em>{label}</em>
    </Link>
  );
}

function isNavKeyCurrent(key: NavKey, workspace: Workspace, pathname: string) {
  if (key === "home") return workspace === "home";
  if (key === "settings") return pathname.startsWith("/dashboard/settings");
  return workspace === key;
}

export function CrmShell({
  userName,
  userRole = "Administrator",
  userAvatarUrl,
  userTeam,
  modules,
  showLogout = false,
  leadForm,
  partnerModal = false,
  children,
}: {
  userName: string;
  userRole?: string;
  userAvatarUrl?: string | null;
  /** Optional team / org label from profile. Empty → show muted placeholder. */
  userTeam?: string | null;
  modules: AdminModule[];
  showLogout?: boolean;
  leadForm?: {
    partners: { id: string; displayName: string; tier: string }[];
    owners: { id: string; name: string }[];
    currentUserId?: string;
  };
  partnerModal?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/dashboard";
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const workspace = workspaceOf(pathname);
  const contextLinks = workspace === "home" ? [] : contextByWorkspace[workspace];
  const allowed = ADMIN_MODULES.filter((module) => modules.includes(module));
  const allowedSet = new Set<NavKey>(["home", "settings", ...allowed]);
  const currentSectionId: NavSectionId | null = pathname.startsWith("/dashboard/settings")
    ? "system"
    : workspace === "home"
      ? null
      : sectionIdForNavKey(workspace);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sectionOpen, setSectionOpen] = useState<Partial<Record<NavSectionId, boolean>>>({});
  const [sectionsReady, setSectionsReady] = useState(false);
  const [railExpanded, setRailExpanded] = useState(true);
  const [railReady, setRailReady] = useState(false);
  const [bottomRecents, setBottomRecents] = useState<NavKey[]>([]);
  const drawerId = useId();
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const teamLabel = userTeam?.trim() || "ยังไม่ระบุทีม";
  const initials = userInitials(userName);
  const avatar = userAvatarUrl?.trim() || "";
  const newLeadOpen = searchParams.get("newLead") === "1";
  const newLeadDuplicate = searchParams.get("duplicate") || undefined;
  const newLeadError = searchParams.get("error") || undefined;
  const newPartnerOpen = searchParams.get("newPartner") === "1";
  const newPartnerError = searchParams.get("error") || undefined;

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("crm-rail-expanded");
      if (stored === "0") setRailExpanded(false);
      if (stored === "1") setRailExpanded(true);
      setBottomRecents(readBottomRecents());
    } catch {
      // ignore
    }
    setRailReady(true);
  }, []);

  useEffect(() => {
    if (workspace === "home") return;
    if (!allowedSet.has(workspace)) return;
    pushBottomRecent(workspace);
    setBottomRecents(readBottomRecents());
    // Only re-record when the active module changes, not when the allow-list identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [workspace, pathname]);

  useEffect(() => {
    if (!railReady) return;
    try {
      window.localStorage.setItem("crm-rail-expanded", railExpanded ? "1" : "0");
    } catch {
      // ignore
    }
  }, [railExpanded, railReady]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SECTION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<NavSectionId, boolean>>;
        if (parsed && typeof parsed === "object") setSectionOpen(parsed);
      }
    } catch {
      // ignore
    }
    setSectionsReady(true);
  }, []);

  useEffect(() => {
    if (!sectionsReady) return;
    try {
      window.localStorage.setItem(SECTION_STORAGE_KEY, JSON.stringify(sectionOpen));
    } catch {
      // ignore
    }
  }, [sectionOpen, sectionsReady]);

  useEffect(() => {
    if (!currentSectionId) return;
    setSectionOpen((prev) => {
      if (prev[currentSectionId] === true) return prev;
      return { ...prev, [currentSectionId]: true };
    });
  }, [currentSectionId]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        menuToggleRef.current?.focus();
      }
      if (event.key !== "Tab") return;
      const root = document.getElementById(drawerId);
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true");
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => drawerCloseRef.current?.focus(), 20);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      window.clearTimeout(t);
    };
  }, [drawerOpen, drawerId]);

  function sectionIsOpen(id: NavSectionId, containsCurrent: boolean) {
    if (Object.prototype.hasOwnProperty.call(sectionOpen, id)) return Boolean(sectionOpen[id]);
    return containsCurrent;
  }

  function toggleSection(id: NavSectionId, containsCurrent: boolean) {
    const next = !sectionIsOpen(id, containsCurrent);
    setSectionOpen((prev) => ({ ...prev, [id]: next }));
  }

  const navBody = (onNavigate?: () => void, opts?: { forceExpanded?: boolean }) => {
    const expandedChrome = Boolean(opts?.forceExpanded || railExpanded);
    return (
      <>
        <div className="crm-rail-group crm-rail-group-home">
          {expandedChrome ? <p className="crm-rail-section">หน้าหลัก</p> : null}
          <RailLink href="/dashboard" navKey="home" current={workspace === "home"} onNavigate={onNavigate} />
        </div>

        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter((item) => allowedSet.has(item));
          if (!visibleItems.length) return null;
          const containsCurrent = visibleItems.some((item) => isNavKeyCurrent(item, workspace, pathname));
          const open = sectionIsOpen(section.id, containsCurrent);
          const panelId = `${drawerId}-section-${section.id}`;

          return (
            <div
              key={section.id}
              className={`crm-rail-group${containsCurrent ? " is-current" : ""}${open ? " is-open" : ""}`}
            >
              <button
                type="button"
                className={`crm-rail-section-toggle${containsCurrent ? " is-current" : ""}`}
                aria-expanded={open}
                aria-controls={panelId}
                title={section.label}
                onClick={() => toggleSection(section.id, containsCurrent)}
              >
                <span className="crm-rail-section-label">
                  <span className="crm-rail-section-label-full">{section.label}</span>
                  <span className="crm-rail-section-label-short">{SECTION_SHORT[section.id]}</span>
                </span>
                <span className={`crm-rail-section-chevron${open ? " is-open" : ""}`} aria-hidden="true">
                  <IconChevron />
                </span>
              </button>
              <div
                id={panelId}
                className={`crm-rail-section-panel${open ? " is-open" : ""}`}
                hidden={!open}
                role="group"
                aria-label={section.label}
              >
                {visibleItems.map((item) => {
                  if (item === "cms") {
                    if (!expandedChrome) {
                      return (
                        <RailLink
                          key="cms"
                          href={navHref("cms")}
                          navKey="cms"
                          current={isCmsPath(pathname)}
                          nested
                          onNavigate={onNavigate}
                        />
                      );
                    }
                    return (
                      <div key="cms" className={`crm-rail-cms-block${isCmsPath(pathname) ? " is-current" : ""}`}>
                        {cmsRailLinks().map((link) => {
                          const current =
                            link.href === "/dashboard/cms"
                              ? pathname === "/dashboard/cms"
                              : pathname === link.href || pathname.startsWith(`${link.href}/`);
                          return (
                            <Link
                              key={link.href}
                              href={link.href}
                              className={`crm-rail-link is-nested is-cms-child${current ? " is-active" : ""}`}
                              aria-current={current ? "page" : undefined}
                              aria-label={link.label}
                              title={link.label}
                              onClick={onNavigate}
                            >
                              <em>{link.label}</em>
                            </Link>
                          );
                        })}
                      </div>
                    );
                  }
                  return (
                    <RailLink
                      key={item}
                      href={navHref(item)}
                      navKey={item}
                      current={isNavKeyCurrent(item, workspace, pathname)}
                      nested
                      onNavigate={onNavigate}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </>
    );
  };

  const railCards = (
    <div className="crm-rail-cards">
      <div
        className="crm-rail-user"
        title={`${userName} · ${userRole}${teamLabel ? ` · ${teamLabel}` : ""}`}
      >
        <span className={`crm-rail-user-avatar${avatar ? " has-photo" : ""}`} aria-hidden="true">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element -- user-uploaded /media path
            <img src={avatar} alt="" />
          ) : (
            initials
          )}
        </span>
        <span className="crm-rail-user-copy">
          <strong>{userName}</strong>
          <em>{userRole}</em>
          <span className={`crm-rail-user-team${userTeam?.trim() ? "" : " is-empty"}`}>{teamLabel}</span>
        </span>
      </div>
      <a className="crm-rail-support" href="mailto:support@thekpiplus.com" title="ติดต่อทีม Support">
        <span className="crm-rail-support-ico" aria-hidden="true">
          <IconHeadset />
        </span>
        <span className="crm-rail-support-copy">
          <strong>ช่วยเหลือ / แจ้งปัญหา</strong>
          <em>ติดต่อทีม Support</em>
        </span>
        <span className="crm-rail-support-ext" aria-hidden="true">
          <IconExternal />
        </span>
      </a>
      <div className="crm-rail-workspace" title="KPI PLUS Admin Workspace">
        <span className="crm-rail-workspace-plus" aria-hidden="true">
          +
        </span>
        <strong>KPI PLUS</strong>
        <em>Admin Workspace</em>
        <span>Version 3.0.0</span>
      </div>
      {showLogout ? (
        <div className="crm-rail-tools">
          <form action={logoutAction}>
            <button type="submit" className="crm-rail-logout-btn" title="ออกจากระบบ" aria-label="ออกจากระบบ">
              ออกจากระบบ
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );

  const shell = (
    <div
      className={`crm-shell crm-shell-app kpi-locale-th${railExpanded ? " is-rail-expanded" : ""}${workspace === "b2b" ? " crm-shell-b2b" : ""}${workspace === "ads" ? " crm-shell-ads" : ""}${workspace === "meta" ? " crm-shell-meta" : ""}${workspace === "seo" ? " crm-shell-seo" : ""}${workspace === "website" ? " crm-shell-website" : ""}${workspace === "conversion" ? " crm-shell-conversion" : ""}${workspace === "management" ? " crm-shell-management" : ""}${workspace === "systems" ? " crm-shell-systems" : ""}${workspace === "hotel_ai" ? " crm-shell-hotel-ai" : ""}${workspace === "training" ? " crm-shell-training" : ""}${workspace === "hotel_marketing" ? " crm-shell-hotel-marketing" : ""}${workspace === "solutions" ? " crm-shell-solutions" : ""}`}
      suppressHydrationWarning
    >
      <aside
        className={`crm-rail crm-rail-desktop${railExpanded ? " is-expanded" : ""}`}
        aria-label="เมนูหลัก"
        suppressHydrationWarning
      >
        <div className="crm-rail-head">
          <a href="/dashboard" className="crm-rail-brand" title="The KPI Plus">
            <img src="/brand/KPIPlus_Symbol_FullColor.svg" alt="" width={36} height={36} />
            <strong className="crm-rail-brand-text">THE KPI PLUS</strong>
          </a>
          <button
            type="button"
            className="crm-rail-toggle"
            aria-label={railExpanded ? "ย่อแถบเมนู" : "ขยายแถบเมนู"}
            aria-expanded={railExpanded}
            title={railExpanded ? "ย่อแถบเมนู" : "ขยายแถบเมนู"}
            onClick={() => setRailExpanded((value) => !value)}
          >
            <span aria-hidden="true">{railExpanded ? "‹" : "›"}</span>
          </button>
        </div>
        <nav className="crm-rail-nav">{navBody()}</nav>
        <div className="crm-rail-foot">{railCards}</div>
      </aside>

      {drawerOpen ? (
        <button
          type="button"
          className="crm-drawer-backdrop"
          aria-label="ปิดเมนู"
          onClick={() => setDrawerOpen(false)}
        />
      ) : null}

      <aside
        id={drawerId}
        className={`crm-drawer${drawerOpen ? " is-open" : ""}`}
        aria-label="เมนูระบบ"
        aria-modal={drawerOpen ? true : undefined}
        role="dialog"
        aria-hidden={!drawerOpen}
      >
        <div className="crm-drawer-head">
          <a href="/dashboard" className="crm-rail-brand" onClick={() => setDrawerOpen(false)}>
            <img src="/brand/KPIPlus_Symbol_FullColor.svg" alt="The KPI Plus" width={36} height={36} />
            <strong className="crm-rail-brand-text">THE KPI PLUS</strong>
          </a>
          <button
            ref={drawerCloseRef}
            type="button"
            className="crm-drawer-close"
            aria-label="ปิดเมนูระบบ"
            onClick={() => {
              setDrawerOpen(false);
              menuToggleRef.current?.focus();
            }}
          >
            ✕
          </button>
        </div>
        <nav className="crm-drawer-nav" aria-label="เมนูนำทางมือถือ">
          {navBody(() => setDrawerOpen(false), { forceExpanded: true })}
        </nav>
        <div className="crm-drawer-foot">{railCards}</div>
      </aside>

      <div className="crm-app">
        <header className="crm-app-top">
          <div className="crm-app-top-left">
            <button
              type="button"
              className="crm-rail-expand-btn"
              aria-label={railExpanded ? "ย่อแถบเมนู" : "ขยายแถบเมนู"}
              aria-expanded={railExpanded}
              title={railExpanded ? "ย่อแถบเมนู" : "ขยายแถบเมนูเพื่อเห็นชื่อเมนู"}
              onClick={() => setRailExpanded((value) => !value)}
            >
              <span aria-hidden="true">{railExpanded ? "◧" : "☰"}</span>
            </button>
            <button
              ref={menuToggleRef}
              type="button"
              className="crm-menu-toggle"
              aria-label="เปิดเมนูระบบ"
              title="เปิดเมนูระบบ"
              aria-expanded={drawerOpen}
              aria-controls={drawerId}
              onClick={() => setDrawerOpen(true)}
            >
              <span aria-hidden="true">☰</span>
              <span className="crm-menu-toggle-label">เมนูระบบ</span>
            </button>
          </div>
          <div className="crm-app-top-right">
            <CrmThemeToggle className="crm-top-theme" />
            <ProfileMenu
              userName={userName}
              userRole={userRole}
              userAvatarUrl={userAvatarUrl}
              showLogout={showLogout}
            />
          </div>
        </header>

        {workspace !== "home" && contextLinks.length ? (
          <CrmSubNav
            moduleLabel={SUBNAV_MODULE_LABEL[workspace]}
            items={contextLinks}
            pathname={pathname}
            search={search}
            showModuleLabel={workspace !== "users" && workspace !== "leads"}
            variant={workspace === "leads" ? "segmented" : "default"}
            trailing={
              workspace === "leads" ? (
                <NewLeadOpenButton className="crm-subnav-cta">+ คีย์ลีด</NewLeadOpenButton>
              ) : null
            }
          />
        ) : null}

        <main className="crm-main" id="crm-main">
          {children}
        </main>
      </div>

      <nav className="crm-bottom-nav" aria-label="เมนูนำทางล่าง">
        {pickBottomNavKeys(
          allowedSet,
          workspace === "home" ? "home" : workspace,
          bottomRecents,
        ).map((key) => {
            const Icon = NAV_ICON[key];
            const current = isNavKeyCurrent(key, workspace, pathname);
            return (
              <Link
                key={key}
                href={navHref(key)}
                className={`crm-bottom-nav-item${current ? " is-active" : ""}`}
                aria-current={current ? "page" : undefined}
              >
                <span className="crm-bottom-nav-ico" aria-hidden="true">
                  <Icon />
                </span>
                <span className="crm-bottom-nav-label">{BOTTOM_NAV_SHORT[key]}</span>
              </Link>
            );
          })}
        <button
          type="button"
          className={`crm-bottom-nav-item is-more${drawerOpen ? " is-active" : ""}`}
          aria-label="เปิดเมนูระบบทั้งหมด"
          aria-expanded={drawerOpen}
          aria-controls={drawerId}
          onClick={() => setDrawerOpen(true)}
        >
          <span className="crm-bottom-nav-ico" aria-hidden="true">
            <IconMore />
          </span>
          <span className="crm-bottom-nav-label">เมนู</span>
        </button>
      </nav>

      <CrmSmoothScroll />
    </div>
  );

  let content: ReactNode = shell;

  if (partnerModal) {
    content = (
      <NewPartnerModalProvider autoOpen={newPartnerOpen} error={newPartnerError}>
        {content}
      </NewPartnerModalProvider>
    );
  }

  if (leadForm) {
    content = (
      <NewLeadModalProvider
        partners={leadForm.partners}
        owners={leadForm.owners}
        currentUserId={leadForm.currentUserId}
        duplicateId={newLeadDuplicate}
        error={newLeadError}
        autoOpen={newLeadOpen}
      >
        {content}
      </NewLeadModalProvider>
    );
  }

  return content;
}
