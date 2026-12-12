import Link from "next/link";
import { notFound } from "next/navigation";
import { CrmSelect } from "@/components/crm/CrmSelect";
import { LeadArchiveButton } from "@/components/crm/LeadArchiveButton";
import { LeadServicesField } from "@/components/crm/LeadServicesField";
import { LeadNoteForm } from "@/components/crm/LeadNoteForm";
import { LeadStageForm } from "@/components/crm/LeadStageForm";
import { completeActivity, scheduleActivity, updateLead } from "@/lib/crm/actions";
import { ACTIVITY_LABEL, ACTIVITY_TYPES } from "@/lib/crm/constants";
import { formInterestLine, formLabel, parseLeadFormDetails } from "@/lib/crm/form-details";
import {
  daysBetween,
  formatDaysInSystem,
  resolveCloseChance,
} from "@/components/crm/pipeline/pipeline-types-ui";
import {
  formatMoney,
  formatThaiDateTime,
  leadById,
  listNoteTemplates,
  pipelineData,
  staffDirectory,
} from "@/lib/crm/queries";
import { sourceLabel } from "@/lib/crm/sources";
import { creditLeadToPartner, recordPayment } from "@/lib/partners/actions";
import { formatBaht } from "@/lib/partners/money";
import { partnerList, statusLabel } from "@/lib/partners/queries";

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [lead, stages, owners, partners, noteTemplates] = await Promise.all([
    leadById(id),
    pipelineData(),
    staffDirectory(),
    partnerList().catch(() => []),
    listNoteTemplates(),
  ]);
  if (!lead) notFound();

  const services = JSON.parse(lead.services || "[]") as string[];
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(lead.tags || "[]") as unknown;
    tags = Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    tags = [];
  }
  const owner = owners.find((item) => item.id === lead.ownerId);
  const partner = "partner" in lead ? lead.partner : null;
  const payments = "payments" in lead ? lead.payments : [];
  const commissions = "commissions" in lead ? lead.commissions : [];
  const formRows = parseLeadFormDetails(lead.rawPayload);
  const interest = formInterestLine(formRows);
  const priorityLabel =
    lead.priority === "urgent"
      ? "เร่งด่วน"
      : lead.priority === "high"
        ? "สูง"
        : lead.priority === "low"
          ? "ต่ำ"
          : "ปกติ";
  const stageIndex = Math.max(
    1,
    stages.findIndex((stage) => stage.id === lead.stageId) + 1,
  );
  const closeChance = resolveCloseChance({
    closeProbability: lead.closeProbability,
    stageIndex,
    isWon: Boolean(lead.stage.isWon),
    isLost: Boolean(lead.stage.isLost),
  });
  const ageDays = daysBetween(lead.createdAt.toISOString());
  const dwellDays = daysBetween((lead.stageEnteredAt ?? lead.createdAt).toISOString());
  const ownersById = Object.fromEntries(owners.map((item) => [item.id, item.name]));
  const stageNameById = Object.fromEntries(stages.map((stage) => [stage.id, stage.nameTh]));

  type TimelineItem = {
    id: string;
    at: Date;
    kind: "activity" | "event";
    title: string;
    detail: string;
    visibility?: "internal" | "client";
    activity?: (typeof lead.activities)[number];
  };

  function parseMentioned(raw: string | null | undefined) {
    try {
      const parsed = JSON.parse(raw || "[]") as unknown;
      return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  const eventTitle = (type: string) => {
    if (type === "stage_change") return "เปลี่ยนขั้น";
    if (type === "note") return "บันทึก / คอมเมนต์";
    if (type === "created") return "สร้างลีด";
    if (type === "updated") return "อัปเดตข้อมูล";
    if (type === "assigned") return "มอบหมาย";
    return type;
  };

  const timeline: TimelineItem[] = [
    ...lead.activities.map((activity) => ({
      id: `activity-${activity.id}`,
      at: activity.completedAt ?? activity.dueAt ?? activity.createdAt,
      kind: "activity" as const,
      title: `${ACTIVITY_LABEL[activity.type as keyof typeof ACTIVITY_LABEL] ?? activity.type} · ${activity.title}`,
      detail: [
        activity.status === "open" ? "เปิดอยู่" : "เสร็จแล้ว",
        formatThaiDateTime(activity.dueAt),
        activity.ownerId ? `มอบหมาย: ${ownersById[activity.ownerId] || "ทีม"}` : null,
        activity.notes,
        activity.outcome,
      ]
        .filter(Boolean)
        .join(" · "),
      activity,
    })),
    ...lead.events.map((event) => {
      const actor = event.userId ? ownersById[event.userId] : null;
      const fromName = event.fromStageId ? stageNameById[event.fromStageId] : null;
      const toName = event.toStageId ? stageNameById[event.toStageId] : null;
      const mentioned = parseMentioned(event.mentionedUserIds)
        .map((id) => ownersById[id])
        .filter(Boolean);
      const movement =
        event.type === "stage_change" && fromName && toName ? `${fromName} → ${toName}` : event.detail;
      const visibility = event.visibility === "client" ? ("client" as const) : ("internal" as const);
      return {
        id: `event-${event.id}`,
        at: event.createdAt,
        kind: "event" as const,
        title: eventTitle(event.type),
        detail: [
          movement,
          actor ? `โดย ${actor}` : null,
          mentioned.length ? `แท็ก: ${mentioned.join(", ")}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        visibility: event.type === "note" ? visibility : undefined,
      };
    }),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="crm-grid">
      <Link href={lead.archivedAt ? "/dashboard/leads?archive=archived" : "/dashboard/leads"} className="text-sm font-semibold text-[#0B6660]">
        ← {lead.archivedAt ? "ลีดที่เก็บไว้" : "ลีดทั้งหมด"}
      </Link>

      <section className="crm-card">
        <p className="text-xs font-extrabold tracking-[.12em] text-[#0B6660]">{lead.stage.nameTh}</p>
        <h1 className="mt-1 text-3xl font-extrabold text-[#3B3B3B]">{lead.contactName}</h1>
        <p className="mt-2">{lead.businessName || lead.formName || "ยังไม่มีชื่อกิจการ"}</p>
        {interest ? <p className="mt-2 font-semibold text-[#0B1F33]">{interest}</p> : null}
        <p className="mt-2 text-sm">
          {sourceLabel(lead.source)}
          {lead.formName ? ` · ${formLabel(lead.formName)}` : ""} · {owner?.name || "ยังไม่มีผู้ดูแล"} · มูลค่า{" "}
          {formatMoney(lead.estimatedValue)} · ความเร่งด่วน {priorityLabel}
          {lead.roomCount != null ? ` · ${lead.roomCount} ห้อง` : ""}
          {lead.roomKeys != null ? ` · ${lead.roomKeys} กุญแจ` : ""}
        </p>
        {tags.length ? (
          <p className="mt-2 flex flex-wrap gap-2 text-sm">
            {tags.map((tag) => (
              <span key={tag} className="rounded-full bg-[#F2F8E2] px-2.5 py-0.5 font-semibold text-[#1a3a02]">
                {tag}
              </span>
            ))}
          </p>
        ) : null}
        {lead.decisionMaker || lead.needs ? (
          <p className="mt-2 text-sm text-[#555555]">
            {lead.decisionMaker ? `ผู้ตัดสินใจ: ${lead.decisionMaker}` : null}
            {lead.decisionMaker && lead.needs ? " · " : null}
            {lead.needs ? `ความต้องการ: ${lead.needs}` : null}
          </p>
        ) : null}
        <p className="mt-2 text-sm text-[#555555]">
          ส่งเมื่อ {formatThaiDateTime(lead.createdAt)} · อยู่ในระบบ {formatDaysInSystem(ageDays)} · อยู่ในขั้นนี้{" "}
          {formatDaysInSystem(dwellDays)} · โอกาสปิด {closeChance}%
          {lead.phone || lead.email ? ` · ${[lead.phone, lead.email].filter(Boolean).join(" · ")}` : ""}
        </p>
        {lead.archivedAt ? (
          <p className="crm-archived-banner">ลีดนี้ถูกเก็บไว้แล้ว จึงไม่โชว์ในรายการหลัก Pipeline และงานวันนี้</p>
        ) : null}
        {lead.pageUrl ? (
          <p className="mt-2 text-sm">
            หน้าเว็บ:{" "}
            <a href={lead.pageUrl} className="font-semibold text-[#0B6660]" target="_blank" rel="noreferrer">
              {lead.pageUrl}
            </a>
          </p>
        ) : null}
        <div className="crm-lead-cta-row">
          {lead.phone ? (
            <a className="kpi-button" href={`tel:${lead.phone}`}>
              โทร
            </a>
          ) : null}
          {lead.email ? (
            <a className="kpi-button" href={`mailto:${lead.email}`}>
              อีเมล
            </a>
          ) : null}
          {lead.phone ? (
            <a className="kpi-button" href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          ) : null}
          <LeadArchiveButton
            leadId={lead.id}
            archived={Boolean(lead.archivedAt)}
            leadName={lead.contactName || lead.businessName || "ลีดนี้"}
          />
        </div>
        <LeadNoteForm
          leadId={lead.id}
          staff={owners.map((item) => ({ id: item.id, name: item.name }))}
          templates={noteTemplates.map((item) => ({ id: item.id, title: item.title, body: item.body }))}
          submitLabel="บันทึกการคุย"
        />
        <LeadStageForm
          leadId={lead.id}
          stageId={lead.stageId}
          outcomeReason={lead.outcomeReason || ""}
          stages={stages.map((item) => ({ id: item.id, nameTh: item.nameTh, isLost: item.isLost }))}
        />
      </section>

      <div className="crm-split">
        <section className="crm-card">
          <h2 className="text-xl font-extrabold">ข้อมูลลีด</h2>
          {formRows.length ? (
            <dl className="mt-4 grid gap-2 rounded-xl bg-[#F2F8E2] p-4 text-sm">
              <p className="font-extrabold text-[#0B1F33]">คำตอบจากแบบฟอร์มเว็บไซต์</p>
              {formRows.map((row) => (
                <div key={row.key} className="grid gap-0.5 sm:grid-cols-[10rem_1fr]">
                  <dt className="font-bold text-[#0B6660]">{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          ) : lead.message ? (
            <p className="mt-4 whitespace-pre-wrap rounded-xl bg-[#F2F8E2] p-4 text-sm">{lead.message}</p>
          ) : null}
          <form action={updateLead} className="mt-3 grid gap-3">
            <input type="hidden" name="leadId" value={lead.id} />
            <label className="text-sm font-bold">
              ชื่อผู้ติดต่อ
              <input className="crm-field" name="contactName" defaultValue={lead.contactName} required />
            </label>
            <label className="text-sm font-bold">
              กิจการ
              <input className="crm-field" name="businessName" defaultValue={lead.businessName} />
            </label>
            <label className="text-sm font-bold">
              ประเภทกิจการ
              <input className="crm-field" name="businessType" defaultValue={lead.businessType} />
            </label>
            <label className="text-sm font-bold">
              เบอร์โทร
              <input className="crm-field" name="phone" defaultValue={lead.phone} />
            </label>
            <label className="text-sm font-bold">
              อีเมล
              <input className="crm-field" name="email" type="email" defaultValue={lead.email} />
            </label>
            <label className="text-sm font-bold">
              ที่ตั้ง
              <input className="crm-field" name="location" defaultValue={lead.location} />
            </label>
            <label className="text-sm font-bold">
              เว็บไซต์
              <input className="crm-field" name="website" defaultValue={lead.website} />
            </label>
            <label className="text-sm font-bold">
              ผู้ดูแล
              <CrmSelect
                name="ownerId"
                aria-label="ผู้ดูแล"
                defaultValue={lead.ownerId ?? ""}
                options={[
                  { value: "", label: "ยังไม่กำหนด" },
                  ...owners.map((item) => ({ value: item.id, label: item.name })),
                ]}
              />
            </label>
            <label className="text-sm font-bold">
              งบประมาณ / มูลค่าโดยประมาณ
              <input className="crm-field" name="estimatedValue" type="number" min="0" defaultValue={lead.estimatedValue ?? ""} />
            </label>
            <label className="text-sm font-bold">
              โอกาสปิด (%)
              <input
                className="crm-field"
                name="closeProbability"
                type="number"
                min="0"
                max="100"
                defaultValue={lead.closeProbability ?? ""}
                placeholder={`ค่าเริ่มตามขั้น ≈ ${closeChance}`}
              />
            </label>
            <label className="text-sm font-bold">
              จำนวนห้อง
              <input className="crm-field" name="roomCount" type="number" min="0" defaultValue={lead.roomCount ?? ""} />
            </label>
            <label className="text-sm font-bold">
              จำนวนกุญแจห้อง
              <input className="crm-field" name="roomKeys" type="number" min="0" defaultValue={lead.roomKeys ?? ""} />
            </label>
            <label className="text-sm font-bold">
              ผู้มีอำนาจตัดสินใจ
              <input className="crm-field" name="decisionMaker" defaultValue={lead.decisionMaker} />
            </label>
            <label className="text-sm font-bold">
              วันที่คาดว่าจะตัดสินใจ
              <input
                className="crm-field"
                name="decisionDate"
                type="date"
                defaultValue={lead.decisionDate ? lead.decisionDate.toISOString().slice(0, 10) : ""}
              />
            </label>
            <label className="text-sm font-bold">
              ความเร่งด่วน
              <CrmSelect
                name="priority"
                aria-label="ความเร่งด่วน"
                defaultValue={lead.priority || "normal"}
                options={[
                  { value: "low", label: "ต่ำ" },
                  { value: "normal", label: "ปกติ" },
                  { value: "high", label: "สูง" },
                  { value: "urgent", label: "เร่งด่วน" },
                ]}
              />
            </label>
            <label className="text-sm font-bold">
              แท็ก / หมวด (คั่นด้วยจุลภาค)
              <input className="crm-field" name="tagsText" defaultValue={tags.join(", ")} placeholder="boutique, ภูเก็ต, website" />
            </label>
            <label className="text-sm font-bold">
              ความต้องการ / ปัญหาที่ต้องแก้
              <textarea className="crm-field" name="needs" rows={3} defaultValue={lead.needs} />
            </label>
            <LeadServicesField selected={services} />
            <label className="text-sm font-bold">
              บันทึกจากลูกค้า / ทีม
              <textarea className="crm-field" name="message" rows={4} defaultValue={lead.message} />
            </label>
            <button className="kpi-button" type="submit">
              บันทึกข้อมูลลีด
            </button>
          </form>
        </section>

        <section className="crm-card">
          <h2 className="text-xl font-extrabold">นัดติดตาม</h2>
          <form action={scheduleActivity} className="mt-3 grid gap-3">
            <input type="hidden" name="leadId" value={lead.id} />
            <label className="text-sm font-bold">
              ประเภท
              <CrmSelect
                name="type"
                aria-label="ประเภท"
                defaultValue="call"
                options={ACTIVITY_TYPES.map((type) => ({
                  value: type,
                  label: ACTIVITY_LABEL[type],
                }))}
              />
            </label>
            <label className="text-sm font-bold">
              หัวข้อ
              <input className="crm-field" name="title" placeholder="เช่น โทรคุยเรื่องราคา" />
            </label>
            <label className="text-sm font-bold">
              กำหนด
              <input className="crm-field" type="datetime-local" name="dueAt" required />
            </label>
            <label className="text-sm font-bold">
              มอบหมายให้
              <CrmSelect
                name="ownerId"
                aria-label="มอบหมายงานให้"
                defaultValue={lead.ownerId || owners[0]?.id || ""}
                options={owners.map((item) => ({ value: item.id, label: item.name }))}
              />
            </label>
            <label className="text-sm font-bold">
              บันทึก
              <textarea className="crm-field" name="notes" rows={3} />
            </label>
            <button className="kpi-button" type="submit">
              ตั้งกิจกรรม
            </button>
          </form>
        </section>
      </div>

      <section className="crm-card">
        <h2 className="text-xl font-extrabold">ไทม์ไลน์</h2>
        <p className="mt-1 text-sm text-[#555555]">โทร · ข้อความ · นัด · อีเมล · คอมเมนต์ · เปลี่ยนสถานะ รวมตามเวลา</p>
        <LeadNoteForm
          leadId={lead.id}
          staff={owners.map((item) => ({ id: item.id, name: item.name }))}
          templates={noteTemplates.map((item) => ({ id: item.id, title: item.title, body: item.body }))}
          compact
        />
        <ul className="mt-4 grid gap-4">
          {timeline.length === 0 ? <li className="text-sm">ยังไม่มีรายการในไทม์ไลน์</li> : null}
          {timeline.map((item) => (
            <li key={item.id} className="rounded-xl border border-[#E3E8EB] bg-[#FAFCF7] p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-[#0B6660]">
                {item.kind === "activity" ? "กิจกรรม" : "บันทึกระบบ"} · {formatThaiDateTime(item.at)}
                {item.visibility === "internal" ? (
                  <span className="ml-2 rounded-full bg-[#F4F4F4] px-2 py-0.5 text-[0.65rem] font-extrabold text-[#3B3B3B]">
                    ภายใน
                  </span>
                ) : null}
                {item.visibility === "client" ? (
                  <span className="ml-2 rounded-full bg-[#F2F8E2] px-2 py-0.5 text-[0.65rem] font-extrabold text-[#1a3a02]">
                    สำหรับลูกค้า
                  </span>
                ) : null}
              </p>
              <p className="mt-1 font-semibold text-[#3B3B3B]">{item.title}</p>
              {item.detail ? <p className="mt-1 whitespace-pre-wrap text-sm text-[#555555]">{item.detail}</p> : null}
              {item.activity && item.activity.status === "open" ? (
                <form action={completeActivity} className="mt-2 grid gap-2">
                  <input type="hidden" name="activityId" value={item.activity.id} />
                  <input className="crm-field" name="outcome" placeholder="ผลลัพธ์การติดตาม" />
                  <input className="crm-field" type="datetime-local" name="nextDueAt" />
                  <input className="crm-field" name="nextTitle" placeholder="กิจกรรมถัดไป" />
                  <label className="text-sm">
                    <input type="checkbox" name="noFollowUp" value="1" className="mr-2" />
                    ไม่ต้องติดตามต่อ
                  </label>
                  <input className="crm-field" name="noFollowUpReason" placeholder="เหตุผลถ้าไม่ติดตามต่อ" />
                  <button className="kpi-button" type="submit">
                    ปิดกิจกรรม
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="crm-card">
        <h2 className="text-xl font-extrabold">พาร์ตเนอร์และค่าคอมมิชชัน</h2>
        {partner ? (
          <p className="mt-2">
            เครดิต:{" "}
            <Link href={`/dashboard/partners/${partner.id}`} className="font-semibold text-[#0B6660]">
              {partner.displayName}
            </Link>
          </p>
        ) : (
          <p className="mt-2">ยังไม่มีพาร์ตเนอร์ที่ได้รับเครดิต</p>
        )}
        <form action={creditLeadToPartner} className="mt-3 grid max-w-lg gap-2">
          <input type="hidden" name="leadId" value={lead.id} />
          <CrmSelect
            name="partnerId"
            aria-label="พาร์ตเนอร์ที่ได้รับเครดิต"
            defaultValue={lead.partnerId ?? ""}
            options={[
              { value: "", label: "ไม่มี" },
              ...partners.map((item) => ({ value: item.id, label: item.displayName })),
            ]}
          />
          <textarea className="crm-field" name="creditNote" defaultValue={lead.creditNote} placeholder="หมายเหตุเครดิต" />
          <button className="kpi-button" type="submit">
            บันทึกเครดิต
          </button>
        </form>
        <form action={recordPayment} className="mt-5 grid max-w-lg gap-2">
          <h3 className="font-extrabold">ยืนยันการรับเงิน</h3>
          <input type="hidden" name="leadId" value={lead.id} />
          <input className="crm-field" name="serviceMonth" placeholder="2026-09" required />
          <input className="crm-field" name="serviceName" placeholder="บริการ" required />
          <input className="crm-field" name="gross" placeholder="ค่าบริการก่อน VAT" />
          <input className="crm-field" name="discount" placeholder="ส่วนลด" />
          <input className="crm-field" name="ineligible" placeholder="รายการที่ไม่เข้าเงื่อนไข" />
          <input className="crm-field" name="vat" placeholder="VAT" />
          <input className="crm-field" name="received" placeholder="ยอดรับจริงไม่รวม VAT" required />
          <label className="text-sm">
            <input type="checkbox" name="confirmed" value="1" className="mr-2" />
            ยืนยันว่ารับเงินจริงแล้ว
          </label>
          <button className="kpi-button" type="submit">
            บันทึกการรับเงิน
          </button>
        </form>
        <ul className="mt-4 grid gap-2">
          {payments.map((payment) => (
            <li key={payment.id} className="text-sm">
              {payment.serviceMonth} · {payment.serviceName} · รับ {formatBaht(payment.receivedSatang)} ·{" "}
              {payment.confirmed ? "ยืนยันแล้ว" : "ยังไม่ยืนยัน / ประมาณการ"}
            </li>
          ))}
          {commissions.map((item) => (
            <li key={item.id} className="text-sm">
              {item.serviceMonth} · {statusLabel(item.status)} · {formatBaht(item.calculatedSatang)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
