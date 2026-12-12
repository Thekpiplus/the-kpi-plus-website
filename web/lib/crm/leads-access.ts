import { isFullAccessRole, normalizeRole } from "./roles";
import { ensurePendingCrmSchema } from "./ensure-pending-schema";

export type LeadsAccessUser = {
  id: string;
  role: string;
};

export type LeadsAccessScope =
  | { mode: "all" }
  | { mode: "owners"; ownerIds: Array<string | null> };

/**
 * Row-level lead visibility (RBAC):
 * - administrators (admin/superadmin) → all leads
 * - managers (staff/user in a CrmSalesTeam) → own + teammates + unassigned
 * - sales team members → own leads + unassigned
 * - other internal roles with leads module → all (ops/support)
 */
export async function leadsAccessScope(user: LeadsAccessUser): Promise<LeadsAccessScope> {
  if (isFullAccessRole(user.role)) return { mode: "all" };
  const role = normalizeRole(user.role);
  if (role === "sales") {
    return { mode: "owners", ownerIds: [user.id, null] };
  }
  // Team-aware: if the user belongs to sales teams, they can see teammates' leads.
  await ensurePendingCrmSchema().catch(() => undefined);
  try {
    const { crmExt } = await import("./prisma-ext");
    const memberships = await crmExt().crmSalesTeamMember.findMany({
      where: { userId: user.id },
      select: { teamId: true },
    });
    if (!memberships.length) return { mode: "all" };
    const teammates = await crmExt().crmSalesTeamMember.findMany({
      where: { teamId: { in: memberships.map((m) => m.teamId) } },
      select: { userId: true },
    });
    const ids = [...new Set([user.id, ...teammates.map((m) => m.userId)])];
    return { mode: "owners", ownerIds: [...ids, null] };
  } catch {
    return { mode: "all" };
  }
}

export function prismaOwnerScope(scope: LeadsAccessScope) {
  if (scope.mode === "all") return {};
  const named = scope.ownerIds.filter((id): id is string => Boolean(id));
  const includeUnassigned = scope.ownerIds.includes(null);
  if (named.length && includeUnassigned) {
    return { OR: [{ ownerId: { in: named } }, { ownerId: null }] };
  }
  if (named.length) return { ownerId: { in: named } };
  if (includeUnassigned) return { ownerId: null };
  return { id: "__none__" };
}

export function canManageAllLeads(user: LeadsAccessUser) {
  return isFullAccessRole(user.role);
}
