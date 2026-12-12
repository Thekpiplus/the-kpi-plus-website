import { NextResponse } from "next/server";
import { requireUser } from "@/lib/crm/auth";
import { hasModule } from "@/lib/crm/modules";
import { buildLeadReports } from "@/lib/crm/report-metrics";
import { normalizeRole } from "@/lib/crm/roles";

export const runtime = "nodejs";

function csvEscape(value: string | number | null | undefined) {
  const raw = value == null ? "" : String(value);
  if (/[",\n\r]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
  return raw;
}

function htmlEscape(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(value: number) {
  return value.toLocaleString("th-TH");
}

export async function GET(request: Request) {
  const user = await requireUser();
  if (!hasModule(user, "leads")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const format = (url.searchParams.get("format") || "csv").toLowerCase();
  const breakdown = url.searchParams.get("breakdown") === "new" ? "new" : "pipeline";
  const role = normalizeRole(user.role);
  const ownerId =
    url.searchParams.get("ownerId") ||
    (role === "sales" ? user.id : "") ||
    undefined;

  const report = await buildLeadReports({
    from: url.searchParams.get("from"),
    to: url.searchParams.get("to"),
    preset: url.searchParams.get("preset"),
    compare: url.searchParams.get("compare"),
    ownerId,
    teamId: url.searchParams.get("teamId"),
  });

  const h = report.headline;
  const day = new Date().toISOString().slice(0, 10);
  const filterSummary = url.search.slice(1) || "(none)";
  const sourceRows = breakdown === "pipeline" ? report.pipelineBySource : report.bySource;
  const ownerRows = breakdown === "pipeline" ? report.pipelineByOwner : report.byOwner;
  const serviceRows = breakdown === "pipeline" ? report.pipelineByService : report.byService;

  if (format === "pdf") {
    const table = (
      title: string,
      rows: { label: string; leads: number; value: number; weighted: number; roomKeys: number }[],
    ) => `
      <h2>${htmlEscape(title)}</h2>
      <table>
        <thead><tr><th>รายการ</th><th>ลีด</th><th>มูลค่า</th><th>ถ่วงน้ำหนัก</th><th>กุญแจ</th></tr></thead>
        <tbody>
          ${
            rows.length
              ? rows
                  .slice(0, 40)
                  .map(
                    (row) =>
                      `<tr><td>${htmlEscape(row.label)}</td><td>${row.leads}</td><td>${money(row.value)}</td><td>${money(row.weighted)}</td><td>${row.roomKeys}</td></tr>`,
                  )
                  .join("")
              : `<tr><td colspan="5">ไม่มีข้อมูล</td></tr>`
          }
        </tbody>
      </table>`;

    const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>KPI Plus · รายงานลีด ${htmlEscape(day)}</title>
  <style>
    body { font-family: Sarabun, Montserrat, sans-serif; color: #3B3B3B; margin: 24px; }
    h1, h2 { color: #0B1F33; margin: 0 0 0.5rem; }
    h2 { font-size: 1rem; margin-top: 1.25rem; }
    .meta, .kpi { font-size: 0.9rem; margin-bottom: 0.75rem; }
    .kpi span { display: inline-block; margin: 0.2rem 1rem 0.2rem 0; }
    table { width: 100%; border-collapse: collapse; font-size: 0.8rem; margin-bottom: 0.5rem; }
    th, td { border: 1px solid #E3E8EB; padding: 0.35rem 0.45rem; text-align: left; }
    th { background: #F2F8E2; }
    @media print { button { display: none; } body { margin: 12px; } }
  </style>
</head>
<body>
  <button type="button" onclick="window.print()">พิมพ์ / บันทึกเป็น PDF</button>
  <h1>KPI Plus · รายงานลีด</h1>
  <div class="meta">
    ช่วง ${htmlEscape(report.range.from)} – ${htmlEscape(report.range.to)} ·
    มุมมองตาราง: ${breakdown === "pipeline" ? "Pipeline เปิดอยู่" : "ลีดใหม่ในช่วง"} ·
    ตัวกรอง: ${htmlEscape(filterSummary)} ·
    โดย ${htmlEscape(user.email || user.name)}
  </div>
  <div class="kpi">
    <span>ลีดใหม่: <strong>${h.newLeads}</strong></span>
    <span>Pipeline: <strong>${money(h.pipelineValue)}</strong></span>
    <span>ถ่วงน้ำหนัก: <strong>${money(h.weightedPipeline)}</strong></span>
    <span>กุญแจ: <strong>${h.roomKeys}</strong></span>
    <span>ปิดได้: <strong>${money(h.closedRevenue)}</strong></span>
    <span>ชนะ: <strong>${h.winRate == null ? "—" : `${Math.round(h.winRate * 100)}%`}</strong></span>
    <span>เงียบ: <strong>${h.staleCount}</strong></span>
  </div>
  ${table("ตามขั้นขาย (Pipeline)", report.byStage)}
  ${table("ตามแหล่งที่มา", sourceRows)}
  ${table("ตามพนักงานขาย", ownerRows)}
  ${table("ตามบริการ", serviceRows)}
  <h2>เป้าหมาย vs จริง</h2>
  <table>
    <thead><tr><th>ขอบเขต</th><th>ตัวชี้วัด</th><th>เป้า</th><th>จริง</th><th>%</th></tr></thead>
    <tbody>
      ${report.targets
        .map((row) => {
          const progress =
            row.target != null && row.target > 0 ? Math.round((row.actual / row.target) * 100) : null;
          return `<tr>
            <td>${htmlEscape(row.scopeLabel)}</td>
            <td>${htmlEscape(row.metricLabel)}</td>
            <td>${row.target == null ? "ไม่มีเป้า" : money(row.target)}</td>
            <td>${money(row.actual)}</td>
            <td>${progress == null ? "—" : `${progress}%`}</td>
          </tr>`;
        })
        .join("")}
    </tbody>
  </table>
  <script>window.addEventListener("load", () => { setTimeout(() => window.print(), 250); });</script>
</body>
</html>`;
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  const lines: string[] = [
    ["section", "key", "label", "value"].join(","),
    ["meta", "rangeFrom", "จาก", report.range.from].map(csvEscape).join(","),
    ["meta", "rangeTo", "ถึง", report.range.to].map(csvEscape).join(","),
    ["meta", "filters", "ตัวกรอง", filterSummary].map(csvEscape).join(","),
    ["meta", "breakdown", "มุมมองตาราง", breakdown].map(csvEscape).join(","),
    ["headline", "newLeads", "ลีดใหม่", h.newLeads].map(csvEscape).join(","),
    ["headline", "pipelineValue", "มูลค่า Pipeline", h.pipelineValue].map(csvEscape).join(","),
    ["headline", "weightedPipeline", "มูลค่าถ่วงน้ำหนัก", h.weightedPipeline].map(csvEscape).join(","),
    ["headline", "roomKeys", "กุญแจห้อง", h.roomKeys].map(csvEscape).join(","),
    ["headline", "closedRevenue", "รายได้ที่ปิดได้", h.closedRevenue].map(csvEscape).join(","),
    ["headline", "winRate", "อัตราชนะ", h.winRate ?? ""].map(csvEscape).join(","),
    ["headline", "leadToClientRate", "ลีด→ลูกค้า", h.leadToClientRate ?? ""].map(csvEscape).join(","),
    ["headline", "staleCount", "ไม่เคลื่อนไหว", h.staleCount].map(csvEscape).join(","),
  ];

  for (const row of report.byStage) {
    lines.push(
      ["byStage", row.key, row.label, `${row.leads}|${row.value}|${row.weighted}|${row.roomKeys}`]
        .map(csvEscape)
        .join(","),
    );
  }
  for (const row of sourceRows) {
    lines.push(
      ["bySource", row.key, row.label, `${row.leads}|${row.value}|${row.weighted}|${row.roomKeys}`]
        .map(csvEscape)
        .join(","),
    );
  }
  for (const row of ownerRows) {
    lines.push(
      ["byOwner", row.key, row.label, `${row.leads}|${row.value}|${row.weighted}|${row.roomKeys}`]
        .map(csvEscape)
        .join(","),
    );
  }
  for (const row of serviceRows) {
    lines.push(
      ["byService", row.key, row.label, `${row.leads}|${row.value}|${row.weighted}|${row.roomKeys}`]
        .map(csvEscape)
        .join(","),
    );
  }
  for (const row of report.lostReasons) {
    lines.push(["lostReason", row.reason, row.reason, `${row.count}|${row.value}`].map(csvEscape).join(","));
  }

  const body = `\uFEFF${lines.join("\r\n")}`;
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kpi-lead-report-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
