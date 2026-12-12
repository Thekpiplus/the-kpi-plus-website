"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteLeadFilterPreset, deletePerformanceTarget, saveLeadFilterPreset } from "@/lib/crm/actions";
import type { ReportSnapshot } from "@/lib/crm/report-metrics";
import { formatBaht } from "@/components/crm/pipeline/pipeline-types-ui";
import { PendingSubmitButton } from "@/components/crm/ui/PendingSubmitButton";
import {
  CrmSectionHeading,
  CrmStatCardTop,
  type CrmHeadingIconName,
  type CrmHeadingTone,
} from "@/components/crm/ui/CrmHeading";
import {
  IconExportCsv,
  IconExportExcel,
  IconExportPdf,
  IconMetricDefs,
} from "@/components/crm/leads/LeadExportIcons";
import "./lead-all-a.css";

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

  const kpiCards: Array<{
    label: string;
    value: string;
    hint: string;
    tone: "lime" | "sky" | "amber" | "rose";
    icon: CrmHeadingIconName;
    iconTone: CrmHeadingTone;
    compare?: { abs: string | null; pct: string | null } | null;
  }> = [
    {
      label: "ลีดใหม่",
      value: num(h.newLeads),
      hint: "สร้างในช่วงที่เลือก",
      tone: "lime",
      icon: "spark",
      iconTone: "brand",
      compare: c ? { abs: deltaAbs(h.newLeads, c.newLeads), pct: deltaPct(h.newLeads, c.newLeads) } : null,
    },
    {
      label: "มูลค่า Pipeline",
      value: formatBaht(h.pipelineValue),
      hint: "ดีลเปิดทั้งหมด",
      tone: "sky",
      icon: "layers",
      iconTone: "sky",
      compare: c
        ? { abs: deltaAbs(h.pipelineValue, c.pipelineValue), pct: deltaPct(h.pipelineValue, c.pipelineValue) }
        : null,
    },
    {
      label: "มูลค่าถ่วงน้ำหนัก",
      value: formatBaht(h.weightedPipeline),
      hint: "value × โอกาสปิด",
      tone: "amber",
      icon: "chart",
      iconTone: "amber",
      compare: c
        ? {
            abs: deltaAbs(h.weightedPipeline, c.weightedPipeline),
            pct: deltaPct(h.weightedPipeline, c.weightedPipeline),
          }
        : null,
    },
    {
      label: "กุญแจห้อง",
      value: num(h.roomKeys),
      hint: "รวมใน Pipeline เปิด",
      tone: "lime",
      icon: "building",
      iconTone: "brand",
      compare: c ? { abs: deltaAbs(h.roomKeys, c.roomKeys), pct: deltaPct(h.roomKeys, c.roomKeys) } : null,
    },
    {
      label: "รายได้ที่ปิดได้",
      value: formatBaht(h.closedRevenue),
      hint: "ปิดในช่วงที่เลือก",
      tone: "sky",
      icon: "check",
      iconTone: "sky",
      compare: c
        ? { abs: deltaAbs(h.closedRevenue, c.closedRevenue), pct: deltaPct(h.closedRevenue, c.closedRevenue) }
        : null,
    },
    {
      label: "อัตราชนะ",
      value: pct(h.winRate),
      hint: `${h.wonCount} ชนะ / ${h.lostCount} แพ้`,
      tone: "amber",
      icon: "check",
      iconTone: "amber",
      compare:
        c?.winRate != null && h.winRate != null
          ? { abs: `${Math.round((h.winRate - c.winRate) * 100)} pt`, pct: deltaPct(h.winRate, c.winRate) }
          : null,
    },
    {
      label: "ลีด→ลูกค้า",
      value: pct(h.leadToClientRate),
      hint: "cohort ตามวันสร้าง",
      tone: "rose",
      icon: "users",
      iconTone: "rose",
    },
    {
      label: "คาดการณ์",
      value: formatBaht(h.forecastDecision),
      hint: `เปิดถ่วงน้ำหนัก ${formatBaht(h.forecastOpenWeighted)}`,
      tone: "sky",
      icon: "calendar",
      iconTone: "sky",
    },
  ];

  return (
    <div className="kpi-lead-all kpi-reports">
      <section className="kpi-lead-all-panel" aria-label="ตัวกรองรายงาน">
        <div className="kpi-lead-all-panel-head">
          <CrmSectionHeading
            title="ช่วงเวลาและตัวกรอง"
            description="เลือกช่วง พนักงาน หรือทีม แล้วส่งออกหรือบันทึกมุมมอง"
            icon="calendar"
            tone="brand"
            href="/dashboard/leads/reports"
          />
          <div className="kpi-reports-export-row">
            <a
              className="kpi-leads-btn-secondary has-icon is-export-csv"
              href={`/api/crm/leads/reports-export?${exportQs()}`}
            >
              <IconExportCsv />
              <span>ส่งออก CSV</span>
            </a>
            <a
              className="kpi-leads-btn-secondary has-icon is-export-excel"
              href={`/api/crm/leads/reports-export?${exportQs("excel")}`}
            >
              <IconExportExcel />
              <span>ส่งออก Excel</span>
            </a>
            <a
              className="kpi-leads-btn-secondary has-icon is-export-pdf"
              href={`/api/crm/leads/reports-export?${exportQs("pdf")}`}
              target="_blank"
              rel="noreferrer"
            >
              <IconExportPdf />
              <span>ส่งออก PDF</span>
            </a>
            <button
              type="button"
              className="kpi-leads-btn-secondary has-icon is-export-defs"
              onClick={() => setDefsOpen((v) => !v)}
            >
              <IconMetricDefs />
              <span>{defsOpen ? "ซ่อนนิยาม" : "นิยามตัวชี้วัด"}</span>
            </button>
          </div>
        </div>

        <div className="kpi-lead-all-chips" role="group" aria-label="พรีเซ็ตช่วงเวลา">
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
              className={`kpi-lead-all-chip${(filterState.preset || "") === item.id ? " is-active" : ""}`}
              onClick={() => applyFilters({ preset: item.id })}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="kpi-reports-filters">
          {!filterState.preset ? (
            <div className="kpi-reports-date-row">
              <label className="kpi-lead-all-field">
                จาก
                <input
                  type="date"
                  value={filterState.from}
                  onChange={(e) => applyFilters({ from: e.target.value, preset: "" })}
                />
              </label>
              <label className="kpi-lead-all-field">
                ถึง
                <input
                  type="date"
                  value={filterState.to}
                  onChange={(e) => applyFilters({ to: e.target.value, preset: "" })}
                />
              </label>
            </div>
          ) : null}

          <label className="kpi-lead-all-field">
            พนักงานขาย
            <select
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
          <label className="kpi-lead-all-field">
            ทีม
            <select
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
            />
            <span>เทียบช่วงก่อนหน้า</span>
          </label>
        </div>

        <div className="kpi-reports-mode-row" role="group" aria-label="มุมมองตารางสรุป">
          <span className="kpi-reports-mode-label">ตารางสรุป</span>
          <button
            type="button"
            className={`kpi-lead-all-chip${breakdownMode === "pipeline" ? " is-active" : ""}`}
            onClick={() => applyFilters({ breakdown: "pipeline" })}
          >
            Pipeline เปิดอยู่
          </button>
          <button
            type="button"
            className={`kpi-lead-all-chip${breakdownMode === "new" ? " is-active" : ""}`}
            onClick={() => applyFilters({ breakdown: "new" })}
          >
            ลีดใหม่ในช่วง
          </button>
          <span className="kpi-reports-mode-hint">
            {breakdownMode === "pipeline"
              ? "แหล่ง / พนักงาน / บริการใช้ชุดเดียวกับมูลค่า Pipeline"
              : `นับเฉพาะลีดที่สร้าง ${periodHint}`}
          </span>
        </div>

        <form action={saveLeadFilterPreset} className="kpi-reports-save-view">
          <input type="hidden" name="query" value={currentReportQuery()} />
          <input
            className="kpi-lead-all-search-like"
            name="name"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="ชื่อมุมมองรายงาน"
            required
          />
          <PendingSubmitButton className="kpi-leads-btn-secondary">บันทึกมุมมอง</PendingSubmitButton>
          {presets.length ? (
            <select
              className="kpi-lead-all-select-like"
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
          <ul className="kpi-reports-defs">
            {report.definitions.map((item) => (
              <li key={item.id}>
                <strong>{item.label}</strong>
                <span>{item.formula}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="kpi-lead-all-stats kpi-reports-stats" aria-label="สรุปตัวชี้วัด">
        {kpiCards.map((item) => {
          const tone =
            item.compare?.pct == null
              ? ""
              : item.compare.pct.startsWith("+")
                ? " is-up"
                : item.compare.pct.startsWith("-")
                  ? " is-down"
                  : "";
          return (
            <div key={item.label} className={`kpi-lead-all-stat is-${item.tone} is-static${tone}`}>
              <CrmStatCardTop
                label={item.label}
                icon={item.icon}
                tone={item.iconTone}
                labelClassName="kpi-lead-all-stat-label"
              />
              <strong className="kpi-lead-all-stat-value">{item.value}</strong>
              <span className="kpi-lead-all-stat-hint">{item.hint}</span>
              {item.compare && (item.compare.abs || item.compare.pct) ? (
                <span className={`kpi-reports-delta${tone}`}>
                  {[item.compare.pct, item.compare.abs].filter(Boolean).join(" · ")} เทียบช่วงก่อน
                </span>
              ) : null}
            </div>
          );
        })}
      </section>

      <DayChart rows={report.byDay} />

      <div className="kpi-reports-layout">
        <div className="kpi-reports-main">
          <BreakdownPanel
            title="ตามขั้นขาย"
            subtitle="ดีลเปิดใน Pipeline"
            icon="layers"
            tone="sky"
            rows={report.byStage}
            linkForRow={(row) => leadAllHref({ stageId: row.key, archive: "active" })}
          />
          <BreakdownPanel
            title="ตามแหล่งที่มา"
            subtitle={breakdownMode === "pipeline" ? "Pipeline เปิดอยู่" : "ลีดใหม่ในช่วง"}
            icon="megaphone"
            tone="brand"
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
            icon="users"
            tone="amber"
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
            icon="grid"
            tone="violet"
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
              <section className="kpi-lead-all-panel">
                <div className="kpi-lead-all-panel-head">
                  <CrmSectionHeading title="กิจกรรมตามคนและประเภท" icon="history" tone="sky" />
                </div>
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

              <section className="kpi-lead-all-panel">
                <div className="kpi-lead-all-panel-head">
                  <CrmSectionHeading title="แปลงขั้นขาย" icon="layers" tone="brand" />
                </div>
                {report.stageMoves.length === 0 ? (
                  <div className="kpi-leads-empty">ยังไม่มีการเปลี่ยนขั้นในช่วงนี้</div>
                ) : (
                  <ul className="kpi-reports-flow-list">
                    {report.stageMoves.slice(0, 30).map((row) => (
                      <li key={`${row.fromStageId}-${row.toStageId}`}>
                        <span>
                          {row.fromLabel} → {row.toLabel}
                        </span>
                        <strong>{row.count}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="kpi-lead-all-panel">
                <div className="kpi-lead-all-panel-head">
                  <CrmSectionHeading title="เหตุผลที่ไม่สำเร็จ" icon="history" tone="rose" />
                </div>
                {report.lostReasons.length === 0 ? (
                  <div className="kpi-leads-empty">ยังไม่มีดีลที่ปิดไม่สำเร็จในช่วงนี้</div>
                ) : (
                  <ul className="kpi-reports-flow-list">
                    {report.lostReasons.map((row) => (
                      <li key={row.reason}>
                        <span>
                          {row.reason} · {row.count} ดีล
                        </span>
                        <strong>{formatBaht(row.value)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>

        <aside className="kpi-reports-side" aria-label="อายุดีลและเป้าหมาย">
          <section className="kpi-lead-all-panel">
            <div className="kpi-lead-all-panel-head">
              <CrmSectionHeading
                title="ไม่เคลื่อนไหว ≥ 7 วัน"
                description={`${report.headline.staleCount} รายการ`}
                icon="history"
                tone="rose"
              />
            </div>
            {report.staleLeads.length === 0 ? (
              <div className="kpi-leads-empty">ไม่มีดีลค้าง</div>
            ) : (
              <ul className="kpi-reports-lead-list">
                {report.staleLeads.map((lead) => (
                  <li key={lead.id}>
                    <Link href={`/dashboard/leads/${lead.id}`}>
                      {lead.contactName || lead.businessName || lead.id}
                    </Link>
                    <span>
                      {lead.stageName} · {lead.ownerName} · ค้าง {lead.daysSinceMovement} วัน
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="kpi-lead-all-panel">
            <div className="kpi-lead-all-panel-head">
              <CrmSectionHeading title="เวลาในขั้น (สูงสุด)" icon="calendar" tone="amber" />
            </div>
            {report.aging.length === 0 ? (
              <div className="kpi-leads-empty">ไม่มีดีลเปิด</div>
            ) : (
              <ul className="kpi-reports-lead-list">
                {report.aging.slice(0, 12).map((lead) => (
                  <li key={lead.id}>
                    <Link href={`/dashboard/leads/${lead.id}`}>
                      {lead.contactName || lead.businessName || lead.id}
                    </Link>
                    <span>
                      {lead.stageName} · ในขั้น {lead.daysInStage} วัน · อายุ {lead.ageDays} วัน
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="kpi-lead-all-panel">
            <div className="kpi-lead-all-panel-head">
              <CrmSectionHeading
                title="เป้าหมาย vs จริง"
                description={
                  <>
                    ตั้งค่าได้ที่ <Link href="/dashboard/settings#sales-targets">Settings</Link>
                  </>
                }
                icon="check"
                tone="brand"
              />
            </div>
            <div className="kpi-leads-table-wrap">
              <table className="kpi-leads-table kpi-reports-targets-table">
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

function BreakdownPanel({
  title,
  subtitle,
  icon,
  tone,
  rows,
  linkForRow,
}: {
  title: string;
  subtitle?: string;
  icon: CrmHeadingIconName;
  tone: CrmHeadingTone;
  rows: ReportSnapshot["byStage"];
  linkForRow?: (row: ReportSnapshot["byStage"][number]) => string;
}) {
  const maxValue = Math.max(1, ...rows.map((row) => row.value || row.leads));
  return (
    <section className="kpi-lead-all-panel">
      <div className="kpi-lead-all-panel-head">
        <CrmSectionHeading title={title} description={subtitle} icon={icon} tone={tone} />
      </div>
      {rows.length === 0 ? (
        <div className="kpi-leads-empty">ไม่มีข้อมูลในมุมมองนี้</div>
      ) : (
        <div className="kpi-leads-table-wrap">
          <table className="kpi-leads-table kpi-reports-breakdown-table">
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
                    <div className="kpi-reports-row-label">
                      {linkForRow ? (
                        <Link href={linkForRow(row)} className="kpi-leads-inline-link">
                          {row.label}
                        </Link>
                      ) : (
                        row.label
                      )}
                      <span
                        className="kpi-reports-mini-bar"
                        style={{ width: `${Math.max(8, ((row.value || row.leads) / maxValue) * 100)}%` }}
                        aria-hidden="true"
                      />
                    </div>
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
  return (
    <section className="kpi-lead-all-panel" aria-label="แนวโน้มรายวัน">
      <div className="kpi-lead-all-panel-head">
        <CrmSectionHeading
          title="แนวโน้มรายวัน"
          description="ลีดใหม่และกิจกรรมในช่วงที่เลือก"
          icon="chart"
          tone="sky"
        />
      </div>
      {!rows.length ? (
        <div className="kpi-leads-empty">ยังไม่มีลีดใหม่ / กิจกรรม / รายได้ปิดในช่วงนี้</div>
      ) : (
        <>
          <div className="kpi-reports-daychart" role="img" aria-label="กราฟลีดและกิจกรรมรายวัน">
            {rows.map((row) => {
              const max = Math.max(1, ...rows.map((r) => Math.max(r.leads, r.activities)));
              return (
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
              );
            })}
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
        </>
      )}
    </section>
  );
}
