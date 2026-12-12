"use client";

import { useState } from "react";
import {
  createSalesTeam,
  deleteSalesTeam,
  updateSalesTeam,
  upsertPerformanceTarget,
} from "@/lib/crm/actions";
import {
  REPORT_TARGET_METRIC_LABEL,
  REPORT_TARGET_METRICS,
  type ReportTargetMetric,
} from "@/lib/crm/report-metrics";
import { PendingSubmitButton } from "@/components/crm/ui/PendingSubmitButton";
import "./leads-a.css";

export function ReportsAdminPanel({
  staff,
  teams,
  defaultFrom,
  defaultTo,
}: {
  staff: { id: string; name: string }[];
  teams: { id: string; name: string; memberIds: string[] }[];
  defaultFrom: string;
  defaultTo: string;
}) {
  const [teamDraft, setTeamDraft] = useState({ name: "", memberIds: [] as string[] });
  const [scopeType, setScopeType] = useState<"org" | "user" | "team">("org");
  const [metric, setMetric] = useState<ReportTargetMetric>("leads");

  return (
    <section className="kpi-leads-panel" aria-label="ตั้งเป้าและทีมขาย">
      <header className="kpi-leads-panel-head">
        <h2>ตั้งเป้า / ทีมขาย</h2>
      </header>

      <form action={createSalesTeam} className="kpi-leads-side-blurb" style={{ display: "grid", gap: "0.5rem" }}>
        <strong>สร้างทีมขาย</strong>
        <input
          className="crm-field"
          name="name"
          placeholder="ชื่อทีม"
          value={teamDraft.name}
          onChange={(e) => setTeamDraft({ ...teamDraft, name: e.target.value })}
          required
        />
        <select
          className="crm-select"
          multiple
          size={Math.min(6, Math.max(3, staff.length))}
          value={teamDraft.memberIds}
          onChange={(e) =>
            setTeamDraft({
              ...teamDraft,
              memberIds: Array.from(e.target.selectedOptions).map((o) => o.value),
            })
          }
        >
          {staff.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
        {teamDraft.memberIds.map((id) => (
          <input key={id} type="hidden" name="memberIds" value={id} />
        ))}
        <PendingSubmitButton className="kpi-leads-btn-secondary">บันทึกทีม</PendingSubmitButton>
      </form>

      {teams.length ? (
        <ul className="kpi-leads-side-list" style={{ marginTop: "0.75rem" }}>
          {teams.map((team) => (
            <li key={team.id} className="kpi-leads-side-item">
              <form action={updateSalesTeam} style={{ display: "grid", gap: "0.35rem" }}>
                <input type="hidden" name="teamId" value={team.id} />
                <input className="crm-field" name="name" defaultValue={team.name} />
                <select
                  className="crm-select"
                  multiple
                  size={3}
                  defaultValue={team.memberIds}
                  name="memberIds"
                >
                  {staff.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
                <PendingSubmitButton className="kpi-leads-btn-secondary">อัปเดต</PendingSubmitButton>
              </form>
              <form action={deleteSalesTeam}>
                <input type="hidden" name="teamId" value={team.id} />
                <PendingSubmitButton className="kpi-leads-btn-secondary">ลบทีม</PendingSubmitButton>
              </form>
            </li>
          ))}
        </ul>
      ) : null}

      <form
        action={upsertPerformanceTarget}
        style={{ display: "grid", gap: "0.5rem", marginTop: "1rem" }}
      >
        <strong>ตั้งเป้าตามช่วง</strong>
        <select
          className="crm-select"
          name="scopeType"
          value={scopeType}
          onChange={(e) => setScopeType(e.target.value as "org" | "user" | "team")}
        >
          <option value="org">ทั้งองค์กร</option>
          <option value="user">รายบุคคล</option>
          <option value="team">ทีม</option>
        </select>
        {scopeType === "user" ? (
          <select className="crm-select" name="scopeId" required>
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        ) : null}
        {scopeType === "team" ? (
          <select className="crm-select" name="scopeId" required>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        ) : null}
        <select
          className="crm-select"
          name="metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value as ReportTargetMetric)}
        >
          {REPORT_TARGET_METRICS.map((id) => (
            <option key={id} value={id}>
              {REPORT_TARGET_METRIC_LABEL[id]}
            </option>
          ))}
        </select>
        <label>
          เริ่ม{" "}
          <input className="crm-field" type="date" name="periodStart" defaultValue={defaultFrom} required />
        </label>
        <label>
          สิ้นสุด{" "}
          <input className="crm-field" type="date" name="periodEnd" defaultValue={defaultTo} required />
        </label>
        <input className="crm-field" name="value" type="number" step="any" placeholder="ค่าเป้า" required />
        <PendingSubmitButton className="kpi-leads-btn-primary">บันทึกเป้า</PendingSubmitButton>
      </form>
    </section>
  );
}
