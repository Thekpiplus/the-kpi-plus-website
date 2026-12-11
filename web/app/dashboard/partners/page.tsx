import Link from "next/link";
import { EmptyState } from "@/components/crm/ui/EmptyState";
import { NewPartnerOpenButton } from "@/components/crm/ui/NewPartnerModal";
import { CrmStatCardTop } from "@/components/crm/ui/CrmHeading";
import { OverviewHero } from "@/components/crm/ui/OverviewHero";
import { formatThaiDateTime } from "@/lib/crm/queries";
import { partnerOverview } from "@/lib/partners/queries";

const QUEUES = [
  {
    href: "/dashboard/partners/list?status=pending",
    key: "applications" as const,
    label: "ใบสมัครรออนุมัติ",
    body: "ตรวจสถานะและ KYC ก่อนเปิดสิทธิพาร์ตเนอร์",
    tone: "warn",
  },
  {
    href: "/dashboard/partners/referrals",
    key: "referrals" as const,
    label: "Referral รอรับ",
    body: "รับหรือปฏิเสธ referral ที่ส่งเข้าคิวตรวจ",
    tone: "info",
  },
  {
    href: "/dashboard/partners/commissions",
    key: "commissions" as const,
    label: "ค่าคอมรออนุมัติ",
    body: "ตรวจยอดคำนวณ ปรับ และอนุมัติก่อนเข้ารอบจ่าย",
    tone: "info",
  },
  {
    href: "/dashboard/partners/payouts",
    key: "payouts" as const,
    label: "รอจ่าย",
    body: "รวมรอบจ่ายและบันทึกหลังโอนจริง",
    tone: "ok",
  },
  {
    href: "/dashboard/partners/payouts",
    key: "overdue" as const,
    label: "จ่ายเกินกำหนด",
    body: "รอบที่ถึง due แล้วยังไม่ได้บันทึกจ่าย",
    tone: "danger",
  },
];

export default async function PartnerAccountingPage() {
  const data = await partnerOverview();
  const openQueue = data.applications + data.referrals + data.commissions + data.payouts;

  return (
    <div className="crm-partners">
      <OverviewHero
        variant="compact"
        eyebrow="Partner Management"
        title="คิวงานพาร์ตเนอร์"
        description="ตรวจอนุมัติพาร์ตเนอร์ ตรวจค่าคอมมิชชัน และติดตามรอบจ่ายในมุมเดียว"
        label="ภาพรวมพาร์ตเนอร์"
        icon="handshake"
        iconHref="/dashboard/partners"
        actions={
          <>
            <Link href="/dashboard/partners/list" className="crm-hero-btn crm-hero-btn-secondary">
              รายชื่อพาร์ตเนอร์
            </Link>
            <NewPartnerOpenButton className="crm-hero-btn crm-hero-btn-primary">เพิ่มพาร์ตเนอร์</NewPartnerOpenButton>
          </>
        }
      />

      <section className="crm-partners-bar" aria-label="สรุปพาร์ตเนอร์">
        <div className="crm-partners-metrics">
          <div>
            <CrmStatCardTop label="พาร์ตเนอร์ทั้งหมด" icon="handshake" tone="sky" />
            <strong>{data.total}</strong>
          </div>
          <div>
            <CrmStatCardTop label="ใช้งานอยู่" icon="check" tone="brand" />
            <strong>{data.active}</strong>
          </div>
          <div>
            <CrmStatCardTop label="คิวรอทำงาน" icon="inbox" tone="amber" />
            <strong>{openQueue}</strong>
          </div>
          <div className={data.overdue > 0 ? "is-alert" : "is-value"}>
            <CrmStatCardTop label="จ่ายเกินกำหนด" icon="history" tone="rose" />
            <strong>{data.overdue}</strong>
          </div>
        </div>
      </section>

      <section className="crm-partners-queues" aria-label="คิวงาน">
        {QUEUES.map((queue) => (
          <Link
            key={queue.key}
            href={queue.href}
            className={`crm-partners-queue is-${queue.tone}${data[queue.key] > 0 ? " has-items" : ""}`}
          >
            <div className="crm-partners-queue-top">
              <p>{queue.label}</p>
              <strong>{data[queue.key]}</strong>
            </div>
            <span>{queue.body}</span>
            <em>เปิดคิว</em>
          </Link>
        ))}
      </section>

      <section className="crm-partners-panel">
        <div className="crm-partners-panel-head">
          <div>
            <h2>กิจกรรมล่าสุด</h2>
            <p>บันทึกการอนุมัติ ตรวจ referral และรอบจ่าย</p>
          </div>
          <Link href="/dashboard/partners/list" className="crm-users-secondary">
            ดูรายชื่อ
          </Link>
        </div>

        {data.audits.length === 0 ? (
          <EmptyState title="ยังไม่มีรายการ" body="เมื่อมีการอนุมัติหรือจ่ายเงิน จะแสดงที่นี่" />
        ) : (
          <ul className="crm-partners-activity">
            {data.audits.map((item) => (
              <li key={item.id}>
                <time dateTime={item.createdAt.toISOString()}>{formatThaiDateTime(item.createdAt)}</time>
                <div>
                  <strong>{item.action}</strong>
                  <span>
                    {item.entityType}
                    {item.entityId ? ` · ${item.entityId.slice(0, 8)}` : ""}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
