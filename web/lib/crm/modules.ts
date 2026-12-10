import type { User } from "@prisma/client";
import { isFullAccessRole, isPartnerRoleValue, normalizeRole } from "@/lib/crm/roles";

export const ADMIN_MODULES = ["leads", "partners", "reservations", "b2b", "ads", "meta", "seo", "website", "conversion", "management", "systems", "hotel_ai", "training", "hotel_marketing", "solutions", "users", "cms"] as const;
export type AdminModule = (typeof ADMIN_MODULES)[number];

export const MODULE_LABEL: Record<AdminModule, string> = {
  leads: "Lead Management",
  partners: "Partner Management",
  reservations: "Reservation Operations",
  b2b: "B2B Sales Operations",
  ads: "Google Ads Operations",
  meta: "Meta Ads Operations",
  seo: "Local Search Operations",
  website: "Website Operations",
  conversion: "Direct Booking Operations",
  management: "Hotel Management Operations",
  systems: "Hotel Systems Operations",
  hotel_ai: "Hotel AI & Automation Workflow",
  training: "Hotel Training Operations",
  hotel_marketing: "Hotel Marketing Editorial Operations",
  solutions: "Hotel Solutions Service Directory",
  users: "Users Management",
  cms: "Content Management System",
};

export const MODULE_PATH: Record<AdminModule, string> = {
  leads: "/dashboard/sales",
  partners: "/dashboard/partners",
  reservations: "/dashboard/reservations",
  b2b: "/dashboard/b2b",
  ads: "/dashboard/ads",
  meta: "/dashboard/meta",
  seo: "/dashboard/seo",
  website: "/dashboard/website",
  conversion: "/dashboard/conversion",
  management: "/dashboard/management",
  systems: "/dashboard/systems",
  hotel_ai: "/dashboard/hotel-ai",
  training: "/dashboard/training",
  hotel_marketing: "/dashboard/hotel-marketing",
  solutions: "/dashboard/solutions",
  users: "/dashboard/users",
  cms: "/dashboard/cms",
};

type AccessUser = Pick<User, "role"> & { modules?: string | null };

export function parseModules(raw: string | null | undefined): AdminModule[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is AdminModule => ADMIN_MODULES.includes(item as AdminModule));
  } catch {
    return [];
  }
}

export function serializeModules(values: string[]) {
  return JSON.stringify(values.filter((item): item is AdminModule => ADMIN_MODULES.includes(item as AdminModule)));
}

export function modulesFromForm(formData: FormData) {
  return serializeModules(formData.getAll("modules").map(String));
}

export function inferredModules(user: AccessUser): AdminModule[] {
  if (isPartnerRoleValue(user.role)) return [];
  if (isFullAccessRole(user.role)) return [...ADMIN_MODULES];
  const stored = parseModules(user.modules);
  if (stored.length) return stored;
  const legacy = String(user.role).toLowerCase();
  if (legacy === "crm") return ["leads"];
  if (legacy === "reviewer" || legacy === "approver" || legacy === "payout") return ["partners"];
  if (
    normalizeRole(user.role) === "staff" ||
    normalizeRole(user.role) === "user" ||
    normalizeRole(user.role) === "sales"
  ) {
    return [];
  }
  return [];
}

export function hasModule(user: AccessUser | null | undefined, module: AdminModule) {
  if (!user || isPartnerRoleValue(user.role)) return false;
  return inferredModules(user).includes(module);
}

export function canManageUsers(user: AccessUser | null | undefined) {
  if (!user || isPartnerRoleValue(user.role)) return false;
  return isFullAccessRole(user.role) || hasModule(user, "users");
}

export function allowedModules(user: AccessUser | null | undefined) {
  if (!user) return [] as AdminModule[];
  return inferredModules(user);
}

export function firstModulePath(user: AccessUser | null | undefined) {
  const first = allowedModules(user)[0];
  return first ? MODULE_PATH[first] : "/dashboard";
}

export function moduleForPath(pathname: string): AdminModule | null {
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
    pathname.startsWith("/dashboard/sales") ||
    pathname.startsWith("/dashboard/pipeline") ||
    pathname.startsWith("/dashboard/leads") ||
    pathname.startsWith("/dashboard/activities")
  ) {
    return "leads";
  }
  return null;
}

export function moduleLabels(user: AccessUser) {
  return inferredModules(user).map((item) => MODULE_LABEL[item]);
}
