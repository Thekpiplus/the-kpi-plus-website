import { NextResponse } from "next/server";
import { requireUser } from "@/lib/crm/auth";
import { leadsAccessScope, prismaOwnerScope } from "@/lib/crm/leads-access";
import { hasModule } from "@/lib/crm/modules";
import { searchLeads, type LeadSearchFilters } from "@/lib/crm/queries";
import { sourceLabel, type LeadOrigin } from "@/lib/crm/sources";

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

function parseServices(raw: string) {
  try {
    const parsed = JSON.parse(raw || "[]") as unknown;
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean).join("; ") : "";
  } catch {
    return "";
  }
}

function buildFilters(url: URL, accessWhere: object): LeadSearchFilters {
  const originParam = url.searchParams.get("origin");
  const origin: LeadOrigin | undefined =
    originParam === "web" || originParam === "manual" ? originParam : undefined;
  return {
    q: url.searchParams.get("q") || undefined,
    origin,
    stageId: url.searchParams.get("stageId") || undefined,
    ownerId: url.searchParams.get("ownerId") || undefined,
    archive:
      url.searchParams.get("archive") === "archived"
        ? "archived"
        : url.searchParams.get("archive") === "all"
          ? "all"
          : "active",
    priority: url.searchParams.get("priority") || undefined,
    tag: url.searchParams.get("tag") || undefined,
    source: url.searchParams.get("source") || undefined,
    service: url.searchParams.get("service") || undefined,
    createdFrom: url.searchParams.get("createdFrom") || undefined,
    createdTo: url.searchParams.get("createdTo") || undefined,
    minValue: url.searchParams.get("minValue") || undefined,
    maxValue: url.searchParams.get("maxValue") || undefined,
    minKeys: url.searchParams.get("minKeys") || undefined,
    maxKeys: url.searchParams.get("maxKeys") || undefined,
    followUp: url.searchParams.get("followUp") || undefined,
    accessWhere,
  };
}

export async function GET(request: Request) {
  const user = await requireUser();
  if (!hasModule(user, "leads")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const format = (url.searchParams.get("format") || "csv").toLowerCase();
  const scope = await leadsAccessScope(user);
  const filters = buildFilters(url, prismaOwnerScope(scope));
  const leads = await searchLeads(filters);
  const generatedAt = new Date().toISOString();
  const filterSummary = [...url.searchParams.entries()]
    .filter(([key]) => key !== "format")
    .map(([key, value]) => `${key}=${value}`)
    .join("; ");

  const totalValue = leads.reduce((sum, lead) => sum + (lead.estimatedValue ?? 0), 0);
  const totalKeys = leads.reduce((sum, lead) => sum + (lead.roomKeys ?? 0), 0);
  const day = generatedAt.slice(0, 10);

  if (format === "pdf") {
    const rows = leads
      .map(
        (lead) => `<tr>
      <td>${htmlEscape(lead.contactName)}</td>
      <td>${htmlEscape(lead.businessName)}</td>
      <td>${htmlEscape(sourceLabel(lead.source))}</td>
      <td>${htmlEscape(lead.stage?.nameTh ?? "")}</td>
      <td>${htmlEscape(lead.estimatedValue ?? "")}</td>
      <td>${htmlEscape(lead.roomKeys ?? "")}</td>
      <td>${htmlEscape(lead.nextActivityAt?.toISOString().slice(0, 10) ?? "")}</td>
    </tr>`,
      )
      .join("\n");
    const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>KPI Plus · ส่งออกลีด ${htmlEscape(day)}</title>
  <style>
    body { font-family: Sarabun, Montserrat, sans-serif; color: #3B3B3B; margin: 24px; }
    h1 { font-size: 1.25rem; margin: 0 0 0.35rem; color: #0B1F33; }
    .meta { font-size: 0.85rem; color: #555; margin-bottom: 1rem; }
    table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
    th, td { border: 1px solid #E3E8EB; padding: 0.35rem 0.45rem; text-align: left; }
    th { background: #F2F8E2; color: #0B1F33; }
    .totals { margin-top: 1rem; font-size: 0.9rem; }
    @media print { button { display: none; } body { margin: 12px; } }
  </style>
</head>
<body>
  <button type="button" onclick="window.print()">พิมพ์ / บันทึกเป็น PDF</button>
  <h1>KPI Plus · รายการลีดที่กรองแล้ว</h1>
  <div class="meta">
    <div>ส่งออกเมื่อ ${htmlEscape(generatedAt)} โดย ${htmlEscape(user.email || user.name)}</div>
    <div>ตัวกรอง: ${htmlEscape(filterSummary || "(ไม่มี)")}</div>
    <div>ช่วงวันที่สร้าง: ${htmlEscape(filters.createdFrom || "—")} ถึง ${htmlEscape(filters.createdTo || "—")}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>ผู้ติดต่อ</th><th>กิจการ / โรงแรม</th><th>แหล่ง</th><th>ขั้น</th>
        <th>มูลค่า</th><th>กุญแจ</th><th>นัดถัดไป</th>
      </tr>
    </thead>
    <tbody>${rows || `<tr><td colspan="7">ไม่มีรายการ</td></tr>`}</tbody>
  </table>
  <div class="totals">
    <strong>รวม</strong> ${leads.length.toLocaleString("th-TH")} ลีด ·
    มูลค่า ${totalValue.toLocaleString("th-TH")} ·
    กุญแจ ${totalKeys.toLocaleString("th-TH")}
  </div>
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

  const headers = [
    "id",
    "contactName",
    "businessName",
    "phone",
    "email",
    "location",
    "source",
    "stage",
    "ownerId",
    "estimatedValue",
    "roomKeys",
    "priority",
    "services",
    "lastContactAt",
    "nextActivityAt",
    "createdAt",
    "outcome",
  ];

  const rows = leads.map((lead) => [
    lead.id,
    lead.contactName,
    lead.businessName,
    lead.phone,
    lead.email,
    lead.location,
    sourceLabel(lead.source),
    lead.stage?.nameTh ?? "",
    lead.ownerId ?? "",
    lead.estimatedValue ?? "",
    lead.roomKeys ?? "",
    lead.priority ?? "",
    parseServices(lead.services),
    lead.lastContactAt?.toISOString() ?? "",
    lead.nextActivityAt?.toISOString() ?? "",
    lead.createdAt.toISOString(),
    lead.outcome ?? "",
  ]);

  const meta = [
    ["exportedAt", generatedAt],
    ["exportedBy", user.email || user.name],
    ["filters", filterSummary || "(none)"],
    ["dateFrom", filters.createdFrom || ""],
    ["dateTo", filters.createdTo || ""],
    ["leadCount", String(leads.length)],
    ["totalEstimatedValue", String(totalValue)],
    ["totalRoomKeys", String(totalKeys)],
  ];

  const lines = [
    ...meta.map((row) => row.map(csvEscape).join(",")),
    "",
    headers.join(","),
    ...rows.map((row) => row.map(csvEscape).join(",")),
  ];
  const body = `\uFEFF${lines.join("\r\n")}`;

  const filename =
    format === "xlsx" || format === "excel"
      ? `kpi-leads-${day}.csv`
      : `kpi-leads-${day}.csv`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
