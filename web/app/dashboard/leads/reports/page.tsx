import { redirect } from "next/navigation";
import { LeadsPageChrome } from "@/components/crm/leads/LeadsPageChrome";
import { LeadReportsWorkspace } from "@/components/crm/leads/LeadReportsWorkspace";
import { requireUser } from "@/lib/crm/auth";
import { hasModule } from "@/lib/crm/modules";
import { isFullAccessRole, normalizeRole } from "@/lib/crm/roles";
import {
  buildLeadReports,
  listSalesTeams,
  resolveReportRange,
} from "@/lib/crm/report-metrics";
import { listLeadFilterPresets, staffDirectory } from "@/lib/crm/queries";

export default async function LeadReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    preset?: string;
    compare?: string;
    ownerId?: string;
    teamId?: string;
    breakdown?: string;
  }>;
}) {
  const user = await requireUser();
  if (!hasModule(user, "leads")) redirect("/dashboard");

  const params = await searchParams;
  const role = normalizeRole(user.role);
  const defaultOwner = role === "sales" && !params.ownerId && !params.teamId ? user.id : params.ownerId;

  const range = resolveReportRange({
    from: params.from,
    to: params.to,
    preset: params.preset || (!params.from && !params.to ? "month" : params.preset),
  });

  const preset =
    params.preset ||
    (!params.from && !params.to ? "month" : "");

  const [report, staff, teams, presets] = await Promise.all([
    buildLeadReports({
      from: params.from,
      to: params.to,
      preset: preset || null,
      compare: params.compare,
      ownerId: defaultOwner,
      teamId: params.teamId,
    }),
    staffDirectory(),
    listSalesTeams(),
    listLeadFilterPresets(user.id, "reports"),
  ]);

  const fromYmd = [
    range.from.getFullYear(),
    String(range.from.getMonth() + 1).padStart(2, "0"),
    String(range.from.getDate()).padStart(2, "0"),
  ].join("-");
  const toYmd = [
    range.to.getFullYear(),
    String(range.to.getMonth() + 1).padStart(2, "0"),
    String(range.to.getDate()).padStart(2, "0"),
  ].join("-");

  return (
    <LeadsPageChrome
      title="รายงานและแดชบอร์ด"
      description="สรุปลีด Pipeline กิจกรรม และเป้า — กรอง เทียบช่วง และส่งออกได้"
      icon="chart"
      meta={`${fromYmd} → ${toYmd}`}
      compact
    >
      <LeadReportsWorkspace
        report={report}
        staff={staff.map((s) => ({ id: s.id, name: s.name }))}
        teams={teams}
        canManage={isFullAccessRole(user.role)}
        presets={presets.map((p) => ({ id: p.id, name: p.name, query: p.query }))}
        filters={{
          preset,
          from: params.from || fromYmd,
          to: params.to || toYmd,
          compare: params.compare || "",
          ownerId: defaultOwner || "",
          teamId: params.teamId || "",
          breakdown: params.breakdown === "new" ? "new" : "pipeline",
        }}
      />
    </LeadsPageChrome>
  );
}
