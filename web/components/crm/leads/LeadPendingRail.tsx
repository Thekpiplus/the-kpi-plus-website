"use client";

import { formatLeadValue } from "@/components/crm/leads/lead-all-types";
import type {
  PendingReason,
  PendingReasonStat,
  PendingScope,
  PendingScopeStat,
} from "@/components/crm/leads/lead-pending-types";
import { CrmSectionHeading } from "@/components/crm/ui/CrmHeading";
import "./lead-pending-a.css";

function ReasonIcon({ tone }: { tone: PendingReasonStat["tone"] }) {
  if (tone === "rose") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 8v5m0 3h.01M10.3 4.3 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tone === "lime") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.7" />
        <path d="M12 8v4l2.5 1.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }
  if (tone === "sky") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 12h12m0 0-3.5-3.5M16 12l-3.5 3.5M20 7v10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tone === "sun") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 5v2m0 10v2m7-7h-2M7 12H5m11.5-4.5-1.4 1.4M8.9 15.1l-1.4 1.4m0-8.6 1.4 1.4m8.6 8.6-1.4-1.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M16 18a4 4 0 0 0-8 0M12 13a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M19.5 18a3 3 0 0 0-2.2-2.9M6.7 15.1A3 3 0 0 0 4.5 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function LeadPendingRail({
  scopes,
  reasons,
  scope,
  reason,
  onScope,
  onReason,
}: {
  scopes: PendingScopeStat[];
  reasons: PendingReasonStat[];
  scope: PendingScope;
  reason: PendingReason | "";
  onScope: (next: PendingScope) => void;
  onReason: (next: PendingReason | "") => void;
}) {
  const pendingTotal = scopes.find((item) => item.id === scope)?.count ?? 0;
  const chartMax = Math.max(1, ...reasons.map((item) => item.count));

  return (
    <section className="kpi-lead-pd" aria-label="แยกตามสาเหตุที่ยังปิดไม่ได้">
      <div className="kpi-lead-pd-head">
        <CrmSectionHeading
          title="แยกตามสาเหตุที่ยังปิดไม่ได้"
          description={`แท่งและการ์ดจากงานค้าง ${pendingTotal} รายการ · คลิกเพื่อกรอง · หนึ่งลีดอาจอยู่ในหลายสาเหตุ`}
          icon="check"
          tone="brand"
          href="/dashboard/leads?view=pending"
        />
      </div>

      <div className="kpi-lead-pd-scopes" role="group" aria-label="ขอบเขตช่องทาง">
        {scopes.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`kpi-lead-pd-scope${scope === item.id ? " is-active" : ""}`}
            aria-pressed={scope === item.id}
            onClick={() => onScope(item.id)}
          >
            {item.label} <strong className="num">{item.count}</strong>
          </button>
        ))}
      </div>

      <div className="kpi-lead-pd-chart" role="list" aria-label="กราฟแท่งจำนวนลีดตามสาเหตุ">
        {reasons.map((item, index) => {
          const active = reason === item.id;
          const barWidth =
            item.count > 0 ? Math.max(8, Math.round((item.count / chartMax) * 100)) : 0;
          return (
            <button
              key={item.id}
              type="button"
              role="listitem"
              className={`kpi-lead-pd-chart-row${active ? " is-active" : ""}${item.count === 0 ? " is-empty" : ""}`}
              style={{ ["--pd-fill" as string]: item.fill }}
              title={`${item.label}: ${item.count} รายการ (${item.share}% ของงานค้าง) · ${formatLeadValue(item.value)}`}
              aria-label={`${item.label} ${item.count} รายการ คิดเป็น ${item.share} เปอร์เซ็นต์ของงานค้าง มูลค่า ${formatLeadValue(item.value)}`}
              aria-pressed={active}
              onClick={() => onReason(active ? "" : item.id)}
            >
              <span className="kpi-lead-pd-chart-index" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="kpi-lead-pd-reason-icon is-inline" aria-hidden="true">
                <ReasonIcon tone={item.tone} />
              </span>
              <span className="kpi-lead-pd-chart-label">{item.label}</span>
              <span className="kpi-lead-pd-chart-track" aria-hidden="true">
                <span className="kpi-lead-pd-chart-bar" style={{ width: `${barWidth}%` }} />
              </span>
              <span className="kpi-lead-pd-chart-meta">
                <strong className="num">{item.count}</strong>
                <em className="num">{item.share}% · {formatLeadValue(item.value)}</em>
              </span>
            </button>
          );
        })}
      </div>

      <p className="kpi-lead-pd-footnote">
        % เทียบกับจำนวนงานค้าง · หนึ่งลีดอาจอยู่ในหลายสาเหตุ จึงรวมกันเกิน 100% ได้
      </p>
    </section>
  );
}
