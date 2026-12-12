"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteLeadFilterPreset, deletePerformanceTarget, saveLeadFilterPreset } from "@/lib/crm/actions";
import type { ReportSnapshot } from "@/lib/crm/report-metrics";
import { formatBaht } from "@/components/crm/pipeline/pipeline-types-ui";
import { PendingSubmitButton } from "@/components/crm/ui/PendingSubmitButton";

function pct(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${Math.round(value * 100)}%`;
}

function num(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toLocaleString("th-TH");
}

function deltaAbs(current: number, previous: number | null | undefined) {
  if (previous == null || !Number.isFinite(previous)) return null;
  const diff = current - previous;
  const sign = diff > 0 ? "+" : "";
  return `${sign}${diff.toLocaleString("th-TH")}`;
}

function deltaPct(current: number, previous: number | null | undefined) {
  if (previous == null || !Number.isFinite(previous) || previous === 0) {
    if (previous === 0 && current > 0) return "+100%";
    return null;
  }
  const change = ((current - previous) / Math.abs(previous)) * 100;
  const sign = change > 0 ? "+" : "";
  return `${sign}${Math.round(change)}%`;
}

function ymd(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function hrefReports(next: Record<string, string | null | undefined>) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) {
    if (value) q.set(key, value);
  }
  const s = q.toString();
  return s ? `/dashboard/leads/reports?${s}` : "/dashboard/leads/reports";
}

function leadAllHref(params: Record<string, string | undefined>) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) q.set(key, value);
  }
  const s = q.toString();
  return s ? `/dashboard/leads?${s}` : "/dashboard/leads";
}

type BreakdownMode = "pipeline" | "new";

export function LeadReportsWorkspace({
  report,
  staff,
  teams,
  canManage,
  filters,
  presets = [],
}: {
  report: ReportSnapshot;
  staff: { id: string; name: string }[];
  teams: { id: string; name: string; memberIds: string[] }[];
  canManage: boolean;
  filters: {
    preset: string;
    from: string;
    to: string;
    compare: string;
    ownerId: string;
    teamId: string;
    breakdown: string;
  };
  presets?: { id: string; name: string; query: string }[];
}) {
  const router = useRouter();
  const [defsOpen, setDefsOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [presetName, setPresetName] = useState("");

  const filterState = useMemo(
    () => ({
      preset: filters.preset || "",
      from: filters.from || ymd(report.range.from),
      to: filters.to || ymd(report.range.to),
      compare: filters.compare || "",
      ownerId: filters.ownerId || "",
      teamId: filters.teamId || "",
      breakdown: (filters.breakdown === "new" ? "new" : "pipeline") as BreakdownMode,
    }),
    [filters, report.range.from, report.range.to],
  );

  const h = report.headline;
  const c = report.compare;
  const breakdownMode = filterState.breakdown;
  const sourceRows = breakdownMode === "pipeline" ? report.pipelineBySource : report.bySource;
  const ownerRows = breakdownMode === "pipeline" ? report.pipelineByOwner : report.byOwner;
  const serviceRows = breakdownMode === "pipeline" ? report.pipelineByService : report.byService;

  function applyFilters(patch: Partial<typeof filterState>) {
    const next = { ...filterState, ...patch };
    router.push(
      hrefReports({
        preset: next.preset || null,
        from: next.preset ? null : next.from,
        to: next.preset ? null : next.to,
        compare: next.compare || null,
        ownerId: next.ownerId || null,
        teamId: next.teamId || null,
        breakdown: next.breakdown === "new" ? "new" : null,
      }),
    );
  }

  function exportQs(format?: string) {
    return new URLSearchParams({
      ...(format ? { format } : {}),
      ...(filterState.preset ? { preset: filterState.preset } : {}),
      ...(!filterState.preset && filterState.from ? { from: filterState.from } : {}),
      ...(!filterState.preset && filterState.to ? { to: filterState.to } : {}),
      ...(filterState.compare ? { compare: filterState.compare } : {}),
      ...(filterState.ownerId ? { ownerId: filterState.ownerId } : {}),
      ...(filterState.teamId ? { teamId: filterState.teamId } : {}),
      ...(filterState.breakdown === "new" ? { breakdown: "new" } : {}),
    }).toString();
  }

  function currentReportQuery() {
    const qs = exportQs();
    return qs ? `_scope=reports&${qs}` : "_scope=reports";
  }

  const periodHint = `${ymd(report.range.from)} → ${ymd(report.range.to)}`;

  return (
    <div className="kpi-leads-main-stack kpi-reports">
      <section className="kpi-leads-panel" aria-label="ตัวกรองรายงาน">
        <header className="kpi-leads-panel-head">
          <h2>ช่วงเวลาและตัวกรอง</h2>
          <div className="kpi-reports-export-row">
            <a className="kpi-leads-btn-secondary" href={`/api/crm/leads/reports-export?${exportQs()}`}>
              ส่งออก CSV
            </a>
            <a className="kpi-leads-btn-secondary" href={`/api/crm/leads/reports-export?${exportQs("excel")}`}>
              ส่งออก Excel
            </a>
            <a
              className="kpi-leads-btn-secondary"
              href={`/api/crm/leads/reports-export?${exportQs("pdf")}`}
              target="_blank"
              rel="noreferrer"
            >
              ส่งออก PDF
            </a>
            <button type="button" className="kpi-leads-btn-secondary" onClick={() => setDefsOpen((v) => !v)}>
              {defsOpen ? "ซ่อนนิยาม" : "นิยามตัวชี้วัด"}
            </button>
          </div>
        </header>

        <div className="kpi-leads-toolbar kpi-reports-filters">
          <div className="kpi-leads-chips" role="group" aria-label="พรีเซ็ตช่วงเวลา">
            {[
              { id: "today", label: "วันนี้" },
              { id: "week", label: "สัปดาห์นี้" },
              { id: "month", label: "เดือนนี้" },
              { id: "last30", label: "30 วัน" },
              { id: "quarter", label: "ไตรมาสนี้" },
              { id: "year", label: "ปีนี้" },
              { id: "", label: "กำหนดเอง" },
            ].map((item) => (
              <button
                key={item.id || "custom"}
                type="button"
                className={`kpi-leads-chip${(filterState.preset || "") === item.id ? " is-active" : ""}`}
                onClick={() => applyFilters({ preset: item.id })}
              >
                {item.label}
              </button>
            ))}
          </div>

          {!filterState.preset ? (
            <div className="kpi-reports-date-row">
              <label>
                จาก{" "}
                <input
                  className="crm-field"
                  type="date"
                  value={filterState.from}
                  onChange={(e) => applyFilters({ from: e.target.value, preset: "" })}
                />
              </label>
              <label>
                ถึง{" "}
                <input
                  className="crm-field"
                  type="date"
                  value={filterState.to}
                  onChange={(e) => applyFilters({ to: e.target.value, preset: "" })}
                />
              </label>
            </div>
          ) : null}

          <label>
            พนักงานขาย{" "}
            <select
              className="crm-select"
              value={filterState.ownerId}
              onChange={(e) => applyFilters({ ownerId: e.target.value, teamId: "" })}
            >
              <option value="">ทั้งหมด</option>
              {staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            ทีม{" "}
            <select
              className="crm-select"
              value={filterState.teamId}
              onChange={(e) => applyFilters({ teamId: e.target.value, ownerId: "" })}
            >
              <option value="">ทั้งหมด</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
          <label className="kpi-reports-check">
            <input
              type="checkbox"
              checked={filterState.compare === "prev"}
              onChange={(e) => applyFilters({ compare: e.target.checked ? "prev" : "" })}
            />{" "}
            เทียบช่วงก่อนหน้า
          </label>
        </div>

        <div className="kpi-reports-mode-row" role="group" aria-label="มุมมองตารางสรุป">
          <span className="kpi-reports-mode-label">ตารางสรุป:</span>
          <button
            type="button"
            className={`kpi-leads-chip${breakdownMode === "pipeline" ? " is-active" : ""}`}
            onClick={() => applyFilters({ breakdown: "pipeline" })}
          >
            Pipeline เปิดอยู่
          </button>
          <button
            type="button"
            className={`kpi-leads-chip${breakdownMode === "new" ? " is-active" : ""}`}
            onClick={() => applyFilters({ breakdown: "new" })}
          >
            ลีดใหม่ในช่วง
          </button>
          <span className="kpi-reports-mode-hint">
            {breakdownMode === "pipeline"
              ? "แหล่ง/พนักงาน/บริการใช้ชุดเดียวกับมูลค่า Pipeline"
              : `นับเฉพาะลีดที่สร้าง ${periodHint}`}
          </span>
        </div>

        <form action={saveLeadFilterPreset} className="kpi-reports-save-view">
          <input type="hidden" name="query" value={currentReportQuery()} />
          <input
            className="crm-field"
            name="name"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="ชื่อมุมมองรายงาน"
            required
          />
          <PendingSubmitButton className="kpi-leads-btn-secondary">บันทึกมุมมอง</PendingSubmitButton>
          {presets.length ? (
            <select
              className="crm-select"
              defaultValue=""
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                router.push(`/dashboard/leads/reports?${value}`);
              }}
            >
              <option value="">มุมมองที่บันทึก…</option>
              {presets.map((preset) => (
                <option key={preset.id} value={preset.query.replace(/^_scope=reports&?/, "")}>
                  {preset.name}
                </option>
              ))}
            </select>
          ) : null}
        </form>
        {presets.length ? (
          <ul className="kpi-leads-side-list kpi-reports-preset-list">
            {presets.map((preset) => (
              <li key={preset.id} className="kpi-leads-side-item">
                <Link href={`/dashboard/leads/reports?${preset.query.replace(/^_scope=reports&?/, "")}`}>
                  {preset.name}
                </Link>{" "}
                <form action={deleteLeadFilterPreset} style={{ display: "inline" }}>
                  <input type="hidden" name="presetId" value={preset.id} />
                  <button type="submit" className="kpi-leads-inline-link">
                    ลบ
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : null}

        {defsOpen ? (
          <ul className="kpi-leads-side-list" style={{ marginTop: "1rem" }}>
            {report.definitions.map((item) => (
              <li key={item.id} className="kpi-leads-side-item">
                <strong>{item.label}</strong>
                <div className="kpi-leads-side-blurb">{item.formula}</div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="kpi-leads-kpi" aria-label="สรุปตัวชี้วัด">
        <Kpi
          label="ลีดใหม่"
          value={num(h.newLeads)}
          hint="สร้างในช่วงที่เลือก"
          compare={c ? { abs: deltaAbs(h.newLeads, c.newLeads), pct: deltaPct(h.newLeads, c.newLeads) } : null}
        />
        <Kpi
          label="มูลค่า Pipeline"
          value={formatBaht(h.pipelineValue)}
          hint="ดีลเปิดทั้งหมด (ไม่ผูกช่วงสร้าง)"
          compare={c ? { abs: deltaAbs(h.pipelineValue, c.pipelineValue), pct: deltaPct(h.pipelineValue, c.pipelineValue) } : null}
        />
        <Kpi
          label="มูลค่าถ่วงน้ำหนัก"
          value={formatBaht(h.weightedPipeline)}
          hint="value × โอกาสปิด"
          compare={
            c
              ? {
                  abs: deltaAbs(h.weightedPipeline, c.weightedPipeline),
                  pct: deltaPct(h.weightedPipeline, c.weightedPipeline),
                }
              : null
          }
        />
        <Kpi
          label="กุญแจห้อง"
          value={num(h.roomKeys)}
          hint="รวมใน Pipeline เปิด"
          compare={c ? { abs: deltaAbs(h.roomKeys, c.roomKeys), pct: deltaPct(h.roomKeys, c.roomKeys) } : null}
        />
        <Kpi
          label="รายได้ที่ปิดได้"
          value={formatBaht(h.closedRevenue)}
          hint="ปิดในช่วงที่เลือก"
          compare={
            c
              ? { abs: deltaAbs(h.closedRevenue, c.closedRevenue), pct: deltaPct(h.closedRevenue, c.closedRevenue) }
              : null
          }
        />
        <Kpi
          label="อัตราชนะ"
          value={pct(h.winRate)}
          hint={`${h.wonCount} ชนะ / ${h.lostCount} แพ้`}
          compare={
            c?.winRate != null && h.winRate != null
              ? {
                  abs: `${Math.round((h.winRate - c.winRate) * 100)} pt`,
                  pct: deltaPct(h.winRate, c.winRate),
                }
              : null
          }
        />
        <Kpi label="ลีด→ลูกค้า" value={pct(h.leadToClientRate)} hint="cohort ตามวันสร้าง" />
        <Kpi
          label="คาดการณ์ (มีวันตัดสินใจ)"
          value={formatBaht(h.forecastDecision)}
          hint={`เปิดถ่วงน้ำหนัก ${formatBaht(h.forecastOpenWeighted)}`}
        />
      </section>

      <DayChart rows={report.byDay} />

      <div className="kpi-leads-layout">
        <div className="kpi-leads-main-stack">
          <BreakdownPanel
            title="ตามขั้นขาย"
            subtitle="ดีลเปิดใน Pipeline"
            rows={report.byStage}
            linkForRow={(row) => leadAllHref({ stageId: row.key, archive: "active" })}
          />
          <BreakdownPanel
            title="ตามแหล่งที่มา"
            subtitle={breakdownMode === "pipeline" ? "Pipeline เปิดอยู่" : "ลีดใหม่ในช่วง"}
            rows={sourceRows}
            linkForRow={(row) =>
              leadAllHref({
                view: "channel",
                source: row.key,
                archive: "active",
                ...(breakdownMode === "new"
                  ? { createdFrom: ymd(report.range.from), createdTo: ymd(report.range.to) }
                  : {}),
              })
            }
          />
          <BreakdownPanel
            title="ตามพนักงานขาย"
            subtitle={breakdownMode === "pipeline" ? "Pipeline เปิดอยู่" : "ลีดใหม่ในช่วง"}
            rows={ownerRows}
            linkForRow={(row) =>
              leadAllHref({
                ownerId: row.key === "unassigned" ? undefined : row.key,
                archive: "active",
                ...(breakdownMode === "new"
                  ? { createdFrom: ymd(report.range.from), createdTo: ymd(report.range.to) }
                  : {}),
              })
            }
          />
          <BreakdownPanel
            title="ตามบริการ"
            subtitle={breakdownMode === "pipeline" ? "Pipeline เปิดอยู่" : "ลีดใหม่ในช่วง"}
            rows={serviceRows}
            linkForRow={(row) =>
              leadAllHref({
                service: row.label,
                archive: "active",
                ...(breakdownMode === "new"
                  ? { createdFrom: ymd(report.range.from), createdTo: ymd(report.range.to) }
                  : {}),
              })
            }
          />

          <button
            type="button"
            className="kpi-leads-btn-secondary kpi-reports-details-toggle"
            onClick={() => setDetailsOpen((v) => !v)}
          >
            {detailsOpen ? "ซ่อนรายละเอียดเพิ่ม" : "แสดงรายละเอียดเพิ่ม (กิจกรรม / แปลงขั้น / สาเหตุแพ้)"}
          </button>

          {detailsOpen ? (
            <>
              <section className="kpi-leads-panel">
                <header className="kpi-leads-panel-head">
                  <h2>กิจกรรมตามคนและประเภท</h2>
                </header>
                {report.activitiesByOwnerType.length === 0 ? (
                  <div className="kpi-leads-empty">ยังไม่มีกิจกรรมในช่วงนี้</div>
                ) : (
                  <div className="kpi-leads-table-wrap">
                    <table className="kpi-leads-table">
                      <thead>
                        <tr>
                          <th>พนักงาน</th>
                          <th>ประเภท</th>
                          <th>จำนวน</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.activitiesByOwnerType.slice(0, 60).map((row) => (
                          <tr key={`${row.ownerId}-${row.type}`}>
                            <td>{row.ownerName}</td>
                            <td>{row.typeLabel}</td>
                            <td>{row.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="kpi-leads-panel">
                <header className="kpi-leads-panel-head">
                  <h2>แปลงขั้นขาย</h2>
                </header>
                {report.stageMoves.length === 0 ? (
                  <div className="kpi-leads-empty">ยังไม่มีการเปลี่ยนขั้นในช่วงนี้</div>
                ) : (
                  <ul className="kpi-leads-side-list">
                    {report.stageMoves.slice(0, 30).map((row) => (
                      <li key={`${row.fromStageId}-${row.toStageId}`} className="kpi-leads-side-item">
                        {row.fromLabel} → {row.toLabel}
                        <strong style={{ marginLeft: "0.5rem" }}>{row.count}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="kpi-leads-panel">
                <header className="kpi-leads-panel-head">
                  <h2>เหตุผลที่ไม่สำเร็จ</h2>
                </header>
                {report.lostReasons.length === 0 ? (
                  <div className="kpi-leads-empty">ยังไม่มีดีลที่ปิดไม่สำเร็จในช่วงนี้</div>
                ) : (
                  <ul className="kpi-leads-side-list">
                    {report.lostReasons.map((row) => (
                      <li key={row.reason} className="kpi-leads-side-item">
                        {row.reason} · {row.count} ดีล · {formatBaht(row.value)}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>

        <aside className="kpi-leads-side-stack" aria-label="อายุดีลและเป้าหมาย">
          <section className="kpi-leads-panel">
            <header className="kpi-leads-panel-head">
              <h2>ไม่เคลื่อนไหว ≥ 7 วัน</h2>
              <span>{report.headline.staleCount}</span>
            </header>
            {report.staleLeads.length === 0 ? (
              <div className="kpi-leads-empty">ไม่มีดีลค้าง</div>
            ) : (
              <ul className="kpi-leads-side-list">
                {report.staleLeads.map((lead) => (
                  <li key={lead.id} className="kpi-leads-side-item">
                    <Link href={`/dashboard/leads/${lead.id}`}>
                      {lead.contactName || lead.businessName || lead.id}
                    </Link>
                    <div className="kpi-leads-side-blurb">
                      {lead.stageName} · {lead.ownerName} · ค้าง {lead.daysSinceMovement} วัน
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="kpi-leads-panel">
            <header className="kpi-leads-panel-head">
              <h2>เวลาในขั้น (สูงสุด)</h2>
            </header>
            {report.aging.length === 0 ? (
              <div className="kpi-leads-empty">ไม่มีดีลเปิด</div>
            ) : (
              <ul className="kpi-leads-side-list">
                {report.aging.slice(0, 12).map((lead) => (
                  <li key={lead.id} className="kpi-leads-side-item">
                    <Link href={`/dashboard/leads/${lead.id}`}>
                      {lead.contactName || lead.businessName || lead.id}
                    </Link>
                    <div className="kpi-leads-side-blurb">
                      {lead.stageName} · ในขั้น {lead.daysInStage} วัน · อายุ {lead.ageDays} วัน
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="kpi-leads-panel">
            <header className="kpi-leads-panel-head">
              <h2>เป้าหมาย vs จริง</h2>
            </header>
            <p className="kpi-leads-side-blurb">
              เป้าผูกกับช่วงวันที่กำหนด — ตั้งค่าได้ที่{" "}
              <Link href="/dashboard/settings#sales-targets">Settings</Link>
            </p>
            <div className="kpi-leads-table-wrap">
              <table className="kpi-leads-table">
                <thead>
                  <tr>
                    <th>ขอบเขต</th>
                    <th>ตัวชี้วัด</th>
                    <th>เป้า</th>
                    <th>จริง</th>
                    <th>คืบหน้า</th>
                  </tr>
                </thead>
                <tbody>
                  {report.targets.map((row) => {
                    const progress =
                      row.target != null && row.target > 0 ? Math.min(999, (row.actual / row.target) * 100) : null;
                    const status =
                      progress == null ? "none" : progress >= 100 ? "hit" : progress >= 70 ? "near" : "miss";
                    return (
                      <tr key={`${row.scopeType}-${row.scopeId}-${row.metric}-${row.id || "none"}`}>
                        <td>{row.scopeLabel}</td>
                        <td>{row.metricLabel}</td>
                        <td>{row.target == null ? "ไม่มีเป้า" : num(row.target)}</td>
                        <td>
                          {num(row.actual)}
                          {canManage && row.id ? (
                            <form action={deletePerformanceTarget} style={{ display: "inline", marginLeft: "0.35rem" }}>
                              <input type="hidden" name="targetId" value={row.id} />
                              <PendingSubmitButton className="kpi-leads-inline-link" pendingLabel="…">
                                ลบ
                              </PendingSubmitButton>
                            </form>
                          ) : null}
                        </td>
                        <td>
                          {progress == null ? (
                            "—"
                          ) : (
                            <div className={`kpi-reports-progress is-${status}`}>
                              <span
                                className="kpi-reports-progress-bar"
                                style={{ width: `${Math.min(100, progress)}%` }}
                              />
                              <span className="kpi-reports-progress-label">{Math.round(progress)}%</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  compare,
}: {
  label: string;
  value: string;
  hint: string;
  compare?: { abs: string | null; pct: string | null } | null;
}) {
  const tone =
    compare?.pct == null
      ? ""
      : compare.pct.startsWith("+")
        ? " is-up"
        : compare.pct.startsWith("-")
          ? " is-down"
          : "";
  return (
    <div className={`kpi-leads-stat is-static${tone}`}>
      <span className="kpi-leads-stat-top">
        <span className="kpi-leads-stat-label">{label}</span>
      </span>
      <strong className="kpi-leads-stat-value">{value}</strong>
      <span className="kpi-leads-stat-hint">{hint}</span>
      {compare && (compare.abs || compare.pct) ? (
        <span className={`kpi-reports-delta${tone}`}>
          {[compare.pct, compare.abs].filter(Boolean).join(" · ")} เทียบช่วงก่อน
        </span>
      ) : null}
    </div>
  );
}

function BreakdownPanel({
  title,
  subtitle,
  rows,
  linkForRow,
}: {
  title: string;
  subtitle?: string;
  rows: ReportSnapshot["byStage"];
  linkForRow?: (row: ReportSnapshot["byStage"][number]) => string;
}) {
  return (
    <section className="kpi-leads-panel">
      <header className="kpi-leads-panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle ? <p className="kpi-leads-side-blurb">{subtitle}</p> : null}
        </div>
      </header>
      {rows.length === 0 ? (
        <div className="kpi-leads-empty">ไม่มีข้อมูลในมุมมองนี้</div>
      ) : (
        <div className="kpi-leads-table-wrap">
          <table className="kpi-leads-table">
            <thead>
              <tr>
                <th>รายการ</th>
                <th>ลีด</th>
                <th>มูลค่า</th>
                <th>ถ่วงน้ำหนัก</th>
                <th>กุญแจ</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 40).map((row) => (
                <tr key={row.key}>
                  <td>
                    {linkForRow ? (
                      <Link href={linkForRow(row)} className="kpi-leads-inline-link">
                        {row.label}
                      </Link>
                    ) : (
                      row.label
                    )}
                  </td>
                  <td>{row.leads}</td>
                  <td>{formatBaht(row.value)}</td>
                  <td>{formatBaht(row.weighted)}</td>
                  <td>{row.roomKeys}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function DayChart({ rows }: { rows: ReportSnapshot["byDay"] }) {
  if (!rows.length) {
    return (
      <section className="kpi-leads-panel" aria-label="แนวโน้มรายวัน">
        <header className="kpi-leads-panel-head">
          <h2>แนวโน้มรายวัน</h2>
        </header>
        <div className="kpi-leads-empty">ยังไม่มีลีดใหม่ / กิจกรรม / รายได้ปิดในช่วงนี้</div>
      </section>
    );
  }

  const max = Math.max(1, ...rows.map((row) => Math.max(row.leads, row.activities, row.closedRevenue > 0 ? 1 : 0)));

  return (
    <section className="kpi-leads-panel" aria-label="แนวโน้มรายวัน">
      <header className="kpi-leads-panel-head">
        <h2>แนวโน้มรายวัน</h2>
      </header>
      <div className="kpi-reports-daychart" role="img" aria-label="กราฟลีดและกิจกรรมรายวัน">
        {rows.map((row) => (
          <div key={row.day} className="kpi-reports-daychart-col" title={`${row.day}: ลีด ${row.leads}`}>
            <div className="kpi-reports-daychart-bars">
              <span
                className="kpi-reports-daychart-bar is-leads"
                style={{ height: `${(row.leads / max) * 100}%` }}
              />
              <span
                className="kpi-reports-daychart-bar is-activities"
                style={{ height: `${(row.activities / max) * 100}%` }}
              />
            </div>
            <span className="kpi-reports-daychart-label">{row.day.slice(5)}</span>
          </div>
        ))}
      </div>
      <div className="kpi-reports-daychart-legend">
        <span>
          <i className="is-leads" /> ลีดใหม่
        </span>
        <span>
          <i className="is-activities" /> กิจกรรม
        </span>
      </div>
      <div className="kpi-leads-table-wrap">
        <table className="kpi-leads-table">
          <thead>
            <tr>
              <th>วัน</th>
              <th>ลีดใหม่</th>
              <th>กิจกรรม</th>
              <th>รายได้ปิด</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`t-${row.day}`}>
                <td>{row.day}</td>
                <td>{row.leads}</td>
                <td>{row.activities}</td>
                <td>{formatBaht(row.closedRevenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
