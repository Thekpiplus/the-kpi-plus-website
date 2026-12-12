import Link from "next/link";
import { EmptyState } from "@/components/crm/ui/EmptyState";
import { OverviewHero } from "@/components/crm/ui/OverviewHero";
import { PendingSubmitButton } from "@/components/crm/ui/PendingSubmitButton";
import { SettingsHubFilter, type SettingsHubItem } from "@/components/crm/ui/SettingsHubFilter";
import { ReportsAdminPanel } from "@/components/crm/leads/ReportsAdminPanel";
import {
  createStage,
  deleteNoteTemplate,
  deleteStage,
  moveStageOrder,
  retryFailedNotification,
  runStaleLeadReminders,
  saveNoteTemplate,
  submitCrmProductFeedback,
  updateCrmProductFeedbackStatus,
  updateStage,
  upsertReminderRule,
} from "@/lib/crm/actions";
import { prisma } from "@/lib/crm/db";
import { requireUser } from "@/lib/crm/auth";
import { notificationEmail, smtpConfigured } from "@/lib/crm/mail";
import {
  MODULE_LABEL,
  canManageUsers,
  hasModule,
  type AdminModule,
} from "@/lib/crm/modules";
import {
  failedNotifications,
  formatThaiDateTime,
  listCrmProductFeedback,
  listNoteTemplates,
  listReminderRules,
  pipelineData,
  staffDirectory,
} from "@/lib/crm/queries";
import { listSalesTeams } from "@/lib/crm/report-metrics";
import { isFullAccessRole, roleLabel } from "@/lib/crm/roles";

const FEEDBACK_CATEGORY_LABEL: Record<string, string> = {
  bug: "บั๊ก / ปัญหา",
  idea: "ไอเดียปรับปรุง",
  ux: "ใช้งานยาก / UX",
  data: "ข้อมูลไม่ถูกต้อง",
  other: "อื่น ๆ",
};

const FEEDBACK_STATUS_LABEL: Record<string, string> = {
  open: "เปิด",
  in_progress: "กำลังติดตาม",
  done: "ปิดแล้ว",
};

/** Module settings pages that exist and persist via real APIs. */
const MODULE_SETTINGS: Array<{
  module: AdminModule;
  href: string;
  title: string;
  body: string;
}> = [
  { module: "partners", href: "/dashboard/partners/settings", title: "Partner · กติกา", body: "กติกาค่าคอมมิชชันและรอบจ่าย" },
  { module: "b2b", href: "/dashboard/b2b/settings", title: "B2B · Settings", body: "สิทธิ์เข้าถึงตามแผนกในโมดูล B2B" },
  { module: "ads", href: "/dashboard/ads/settings", title: "Google Ads · Settings", body: "สิทธิ์เข้าถึงทีม Ads" },
  { module: "meta", href: "/dashboard/meta/settings", title: "Meta Ads · Settings", body: "สิทธิ์เข้าถึงทีม Meta" },
  { module: "seo", href: "/dashboard/seo/settings", title: "SEO · Settings", body: "สิทธิ์เข้าถึง Local Search" },
  { module: "website", href: "/dashboard/website/settings", title: "Website · Settings", body: "สิทธิ์เข้าถึง Website Ops" },
  { module: "conversion", href: "/dashboard/conversion/settings", title: "Direct Booking · Settings", body: "สิทธิ์เข้าถึง Conversion" },
  { module: "management", href: "/dashboard/management/settings", title: "Management · Settings", body: "สิทธิ์เข้าถึง Hotel Management" },
  { module: "systems", href: "/dashboard/systems/settings", title: "Systems · Settings", body: "สิทธิ์เข้าถึง Hotel Systems" },
  { module: "hotel_ai", href: "/dashboard/hotel-ai/settings", title: "Hotel AI · Settings", body: "สิทธิ์และบอร์ด Hotel AI" },
  { module: "training", href: "/dashboard/training/settings", title: "Training · Settings", body: "สิทธิ์และบอร์ดอบรม" },
  {
    module: "hotel_marketing",
    href: "/dashboard/hotel-marketing/settings",
    title: "Hotel Marketing · Settings",
    body: "สิทธิ์และบอร์ด editorial",
  },
  { module: "solutions", href: "/dashboard/solutions/settings", title: "Solutions · Settings", body: "ค่าเริ่มต้นและสิทธิ์ Solutions" },
  { module: "cms", href: "/dashboard/cms/globals", title: "CMS · ตั้งค่าเว็บ", body: "Globals ของเว็บไซต์สาธารณะ" },
];

export default async function SettingsPage() {
  const [user, stages, stageLeadCounts, notifications, crmFeedback, noteTemplates, reminderRules, staff, teams] =
    await Promise.all([
      requireUser(),
      pipelineData(),
      prisma().lead.groupBy({ by: ["stageId"], _count: { _all: true } }),
      failedNotifications(),
      listCrmProductFeedback(),
      listNoteTemplates(),
      listReminderRules(),
      staffDirectory(),
      listSalesTeams(),
    ]);
  const leadCountByStage = new Map(stageLeadCounts.map((row) => [row.stageId, row._count._all]));

  const manageUsers = canManageUsers(user);
  const manageLeadAutomation = isFullAccessRole(user.role);
  const todayYmd = new Date().toISOString().slice(0, 10);
  const monthStartYmd = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-01`;
  const notifyEmail = notificationEmail();
  const smtpReady = smtpConfigured();

  const hubItems: SettingsHubItem[] = [
    ...(manageUsers
      ? [
          {
            href: "/dashboard/users",
            title: "รายชื่อผู้ใช้",
            body: "เพิ่ม แก้ไข ปลดล็อก และกำหนดโมดูลต่อบัญชี",
            meta: "ผู้ใช้งานและสิทธิ์",
            searchText: "ผู้ใช้ users รายชื่อ โมดูล บัญชี",
          },
          {
            href: "/dashboard/users/roles",
            title: "บทบาทและสิทธิ์",
            body: "สรุปบทบาทในระบบ — แก้สิทธิ์จริงที่หน้ารายชื่อผู้ใช้",
            meta: "ผู้ใช้งานและสิทธิ์",
            searchText: "บทบาท สิทธิ์ roles permission แผนก",
          },
          {
            href: "/dashboard/users/logs",
            title: "บันทึกการเข้าใช้",
            body: "ตรวจประวัติ login ของทีม",
            meta: "ผู้ใช้งานและสิทธิ์",
            searchText: "login log บันทึก เข้าใช้",
          },
        ]
      : []),
    {
      href: "#pipeline-stages",
      title: "ขั้นขาย Pipeline",
      body: "เพิ่ม เปลี่ยนชื่อ จัดลำดับ และทำเครื่องหมายชนะ/แพ้",
      meta: "ตั้งค่าระบบ",
      searchText: "pipeline ขั้น stage ชื่อขั้น",
    },
    {
      href: "#crm-feedback",
      title: "Feedback ต่อ CRM",
      body: "ส่งความคิดเห็น บั๊ก หรือไอเดีย พร้อมหมวดและสถานะติดตาม",
      meta: "ตั้งค่าระบบ",
      searchText: "feedback crm ความคิดเห็น บั๊ก ไอเดีย",
    },
    {
      href: "#note-templates",
      title: "แม่แบบบันทึก / ข้อความ",
      body: "เทมเพลต follow-up ที่ใช้ซ้ำในหน้ารายละเอียดลีด",
      meta: "Lead Management",
      searchText: "template แม่แบบ บันทึก follow-up",
    },
    ...(isFullAccessRole(user.role)
      ? [
          {
            href: "#sales-targets",
            title: "เป้าขายและทีม",
            body: "ตั้งทีมขายและเป้าตัวชี้วัด แล้วเทียบจริงในหน้ารายงาน",
            meta: "Lead Management",
            searchText: "target เป้า ทีมขาย team sales reports",
          },
          {
            href: "#reminder-rules",
            title: "กฎเตือนลีดเงียบ",
            body: "ตั้งจำนวนวันไม่มีกิจกรรม แล้วรันสร้างงานเตือนเจ้าของลีด",
            meta: "Lead Management",
            searchText: "reminder stale automation เตือน ลีดเงียบ",
          },
        ]
      : []),
    {
      href: "#notifications",
      title: "การแจ้งเตือน",
      body: "สถานะอีเมลและรายการส่งไม่สำเร็จ — ค่า SMTP อ่านจาก env",
      meta: "การแจ้งเตือน",
      searchText: "แจ้งเตือน notification อีเมล smtp",
    },
    ...MODULE_SETTINGS.filter((item) => hasModule(user, item.module)).map((item) => ({
      href: item.href,
      title: item.title,
      body: item.body,
      meta: `โมดูล · ${MODULE_LABEL[item.module]}`,
      searchText: `${item.title} ${item.body} ${MODULE_LABEL[item.module]} ${item.module}`.toLowerCase(),
    })),
  ].map((item) => ({
    ...item,
    searchText: item.searchText.toLowerCase(),
  }));

  return (
    <div className="crm-settings">
      <OverviewHero
        variant="compact"
        eyebrow="จัดการระบบ"
        badge={<span className="crm-hero-badge">{roleLabel(user.role)}</span>}
        title="ตั้งค่าระบบ"
        description="จัดหมวดการตั้งค่าที่มีในระบบ — แก้ไขได้เฉพาะส่วนที่ API รองรับจริง"
        label="ตั้งค่าระบบ"
        icon="settings"
        iconHref="/dashboard/settings"
        actions={
          manageUsers ? (
            <Link href="/dashboard/users" className="crm-hero-btn crm-hero-btn-primary">
              เปิด Users Management
            </Link>
          ) : undefined
        }
      />

      <section className="crm-settings-note" aria-label="ขอบเขตการตั้งค่า">
        <h2>ขอบเขตปัจจุบัน</h2>
        <ul>
          <li>
            สิทธิ์แอดมินใช้ <strong>บทบาท</strong> และ <strong>โมดูลต่อบัญชี</strong> — ยังไม่มีเมทริกซ์ตามแผนกหรือตำแหน่งงานระดับทั้งระบบ
          </li>
          <li>การตั้งค่าโมดูล (สิทธิ์แผนกในแต่ละ ops) อยู่ที่ Settings ของโมดูลนั้น และต้องมีสิทธิ์จัดการในโมดูล</li>
          <li>อีเมลแจ้งเตือน / SMTP อ่านจาก environment — ไม่มีฟอร์มบันทึกในหน้านี้</li>
        </ul>
      </section>

      <section className="crm-settings-panel" aria-labelledby="crm-settings-hub-heading">
        <div className="crm-settings-panel-head">
          <div>
            <h2 id="crm-settings-hub-heading">หมวดและทางลัด</h2>
            <p>แสดงเฉพาะหน้าที่บัญชีนี้เข้าถึงได้</p>
          </div>
        </div>
        {hubItems.length ? (
          <SettingsHubFilter items={hubItems} />
        ) : (
          <EmptyState title="ยังไม่มีหมวดที่เข้าถึงได้" body="ติดต่อผู้ดูแลเพื่อเปิดสิทธิ์โมดูล" compact />
        )}
      </section>

      <section className="crm-settings-panel" aria-labelledby="crm-settings-account-heading">
        <div className="crm-settings-panel-head">
          <div>
            <h2 id="crm-settings-account-heading">บัญชีที่เข้าใช้อยู่</h2>
            <p>ข้อมูลจากเซสชันปัจจุบัน — แก้ไขโปรไฟล์ทีมได้ที่ Users Management</p>
          </div>
          {manageUsers ? (
            <Link href="/dashboard/users" className="crm-settings-panel-link">
              จัดการผู้ใช้
            </Link>
          ) : null}
        </div>
        <dl className="crm-settings-dl">
          <div>
            <dt>ชื่อ</dt>
            <dd>{user.name || "—"}</dd>
          </div>
          <div>
            <dt>บทบาท</dt>
            <dd>{roleLabel(user.role)}</dd>
          </div>
          <div>
            <dt>อีเมล</dt>
            <dd>{user.email || "—"}</dd>
          </div>
          <div>
            <dt>เบอร์โทร</dt>
            <dd>{user.phone || "—"}</dd>
          </div>
        </dl>
      </section>

      <section id="crm-feedback" className="crm-settings-panel" aria-labelledby="crm-settings-feedback-heading">
        <div className="crm-settings-panel-head">
          <div>
            <h2 id="crm-settings-feedback-heading">Feedback ต่อระบบ CRM</h2>
            <p>สำหรับทีมภายใน — ไม่ผูกกับลีดลูกค้า · มีหมวด วันที่ และสถานะติดตาม</p>
          </div>
        </div>

        <form className="crm-settings-feedback-form" action={submitCrmProductFeedback}>
          <label className="crm-settings-field">
            <span>หมวด</span>
            <select className="crm-field" name="category" defaultValue="idea">
              <option value="bug">บั๊ก / ปัญหา</option>
              <option value="idea">ไอเดียปรับปรุง</option>
              <option value="ux">ใช้งานยาก / UX</option>
              <option value="data">ข้อมูลไม่ถูกต้อง</option>
              <option value="other">อื่น ๆ</option>
            </select>
          </label>
          <label className="crm-settings-field crm-settings-feedback-body">
            <span>รายละเอียด</span>
            <textarea
              className="crm-field"
              name="body"
              rows={3}
              required
              placeholder="อธิบายสิ่งที่เจอ หรือสิ่งที่อยากให้ปรับปรุง"
            />
          </label>
          <PendingSubmitButton className="kpi-button crm-users-primary" pendingLabel="กำลังส่ง…">
            ส่ง Feedback
          </PendingSubmitButton>
        </form>

        {crmFeedback.length === 0 ? (
          <EmptyState title="ยังไม่มี Feedback" body="ส่งรายการแรกด้านบน" compact />
        ) : (
          <ul className="crm-settings-feedback-list">
            {crmFeedback.map((item) => (
              <li key={item.id} className="crm-settings-feedback-item">
                <div className="crm-settings-feedback-main">
                  <p className="crm-settings-feedback-meta">
                    <span className="crm-settings-stage-flag">{FEEDBACK_CATEGORY_LABEL[item.category] || item.category}</span>
                    <span className={`crm-settings-stage-flag is-status-${item.status}`}>
                      {FEEDBACK_STATUS_LABEL[item.status] || item.status}
                    </span>
                    <span>
                      {item.authorName} · {formatThaiDateTime(item.createdAt)}
                    </span>
                  </p>
                  <p className="crm-settings-feedback-body-text">{item.body}</p>
                </div>
                <form className="crm-settings-feedback-status" action={updateCrmProductFeedbackStatus}>
                  <input type="hidden" name="feedbackId" value={item.id} />
                  <label className="crm-settings-field">
                    <span>สถานะติดตาม</span>
                    <select className="crm-field" name="status" defaultValue={item.status}>
                      <option value="open">เปิด</option>
                      <option value="in_progress">กำลังติดตาม</option>
                      <option value="done">ปิดแล้ว</option>
                    </select>
                  </label>
                  <PendingSubmitButton className="kpi-leads-btn-secondary" pendingLabel="…">
                    อัปเดต
                  </PendingSubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="notifications" className="crm-settings-panel" aria-labelledby="crm-settings-notify-heading">
        <div className="crm-settings-panel-head">
          <div>
            <h2 id="crm-settings-notify-heading">การแจ้งเตือน</h2>
            <p>ค่าคอนฟิกจากเซิร์ฟเวอร์ และคิวที่ส่งไม่สำเร็จ</p>
          </div>
        </div>

        <div className="crm-settings-status-grid" role="list">
          <div className="crm-settings-status" role="listitem">
            <span className="crm-settings-status-label">อีเมลรับลีด</span>
            <strong className="crm-settings-status-value">{notifyEmail || "ยังไม่ตั้งค่า"}</strong>
            <span className="crm-settings-status-hint">
              {notifyEmail ? "อ่านจาก LEAD_NOTIFICATION_EMAIL" : "ยังไม่ตั้ง LEAD_NOTIFICATION_EMAIL"}
            </span>
          </div>
          <div className="crm-settings-status" role="listitem">
            <span className="crm-settings-status-label">SMTP</span>
            <strong className={`crm-settings-status-value${smtpReady ? " is-ok" : " is-warn"}`}>
              {smtpReady ? "พร้อมส่ง" : "ยังไม่ตั้ง"}
            </strong>
            <span className="crm-settings-status-hint">
              {smtpReady ? "พร้อมส่งอีเมลจริง" : "โหมดพัฒนาอาจบันทึกในคอนโซล — แก้ที่ env ไม่ใช่ฟอร์มนี้"}
            </span>
          </div>
        </div>

        <div className="crm-settings-subhead">
          <h3>การแจ้งเตือนที่ยังไม่สำเร็จ</h3>
          <p>กดส่งใหม่จะเรียก API เดิมของระบบ</p>
        </div>
        {notifications.length === 0 ? (
          <EmptyState title="ไม่มีรายการค้าง" body="เมื่อการส่งอีเมลล้มเหลว จะแสดงที่นี่" compact />
        ) : (
          <ul className="crm-settings-notify-list">
            {notifications.map((item) => (
              <li key={item.id} className="crm-settings-notify-item">
                <div>
                  <p className="crm-settings-notify-title">
                    {item.lead.contactName}
                    <span className="crm-settings-notify-meta">
                      {" "}
                      · {item.status} · {item.toEmail || "ไม่มีผู้รับ"}
                    </span>
                  </p>
                </div>
                <form
                  action={async () => {
                    "use server";
                    await retryFailedNotification(item.id);
                  }}
                >
                  <PendingSubmitButton className="crm-hero-btn crm-hero-btn-secondary" pendingLabel="กำลังส่ง…">
                    ส่งใหม่
                  </PendingSubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="pipeline-stages" className="crm-settings-panel" aria-labelledby="crm-settings-stages-heading">
        <div className="crm-settings-panel-head">
          <div>
            <h2 id="crm-settings-stages-heading">ขั้นขาย Pipeline</h2>
            <p>เพิ่ม เปลี่ยนชื่อ จัดลำดับ ทำเครื่องหมายชนะ/แพ้ และลบขั้นที่ไม่มีลีด</p>
          </div>
          {hasModule(user, "leads") ? (
            <Link href="/dashboard/pipeline" className="crm-settings-panel-link">
              เปิด Pipeline
            </Link>
          ) : null}
        </div>

        <form className="crm-settings-stage-create" action={createStage}>
          <h3 className="crm-settings-stage-create-title">เพิ่มขั้นใหม่</h3>
          <label className="crm-settings-field">
            <span>ชื่อภาษาไทย</span>
            <input className="crm-field" name="nameTh" required placeholder="เช่น นัดเดโม" />
          </label>
          <label className="crm-settings-field">
            <span>ชื่อภาษาอังกฤษ</span>
            <input className="crm-field" name="name" placeholder="Demo scheduled" />
          </label>
          <label className="crm-settings-check">
            <input type="checkbox" name="isWon" value="1" />
            <span>ขั้นชนะ (Won)</span>
          </label>
          <label className="crm-settings-check">
            <input type="checkbox" name="isLost" value="1" />
            <span>ขั้นไม่สำเร็จ (Lost)</span>
          </label>
          <PendingSubmitButton className="kpi-button crm-users-primary" pendingLabel="กำลังเพิ่ม…">
            เพิ่มขั้น
          </PendingSubmitButton>
        </form>

        {stages.length === 0 ? (
          <EmptyState title="ยังไม่มีขั้นในระบบ" body="เพิ่มขั้นด้านบน หรือ seed จากระบบ" compact />
        ) : (
          <ul className="crm-settings-stage-list">
            {stages.map((stage, index) => {
              const leadCount = leadCountByStage.get(stage.id) ?? 0;
              return (
                <li key={stage.id} className="crm-settings-stage-card">
                  <div className="crm-settings-stage-meta">
                    <span className="crm-settings-stage-order">#{index + 1}</span>
                    <span className="crm-settings-stage-count">{leadCount} ลีด</span>
                    {stage.isWon ? <span className="crm-settings-stage-flag is-won">Won</span> : null}
                    {stage.isLost ? <span className="crm-settings-stage-flag is-lost">Lost</span> : null}
                  </div>
                  <form className="crm-settings-stage-form" action={updateStage}>
                    <input type="hidden" name="stageId" value={stage.id} />
                    <label className="crm-settings-field">
                      <span>ชื่อภาษาไทย</span>
                      <input className="crm-field" name="nameTh" defaultValue={stage.nameTh} required />
                    </label>
                    <label className="crm-settings-field">
                      <span>ชื่อภาษาอังกฤษ</span>
                      <input className="crm-field" name="name" defaultValue={stage.name} required />
                    </label>
                    <label className="crm-settings-check">
                      <input type="checkbox" name="isWon" value="1" defaultChecked={stage.isWon} />
                      <span>ขั้นชนะ</span>
                    </label>
                    <label className="crm-settings-check">
                      <input type="checkbox" name="isLost" value="1" defaultChecked={stage.isLost} />
                      <span>ขั้นไม่สำเร็จ</span>
                    </label>
                    <PendingSubmitButton
                      className="kpi-button crm-users-primary crm-settings-save"
                      pendingLabel="กำลังบันทึก…"
                    >
                      บันทึกขั้น
                    </PendingSubmitButton>
                  </form>
                  <div className="crm-settings-stage-actions">
                    <form action={moveStageOrder}>
                      <input type="hidden" name="stageId" value={stage.id} />
                      <input type="hidden" name="direction" value="up" />
                      <PendingSubmitButton
                        className="kpi-leads-btn-secondary"
                        pendingLabel="…"
                        disabled={index === 0}
                      >
                        ขึ้น
                      </PendingSubmitButton>
                    </form>
                    <form action={moveStageOrder}>
                      <input type="hidden" name="stageId" value={stage.id} />
                      <input type="hidden" name="direction" value="down" />
                      <PendingSubmitButton
                        className="kpi-leads-btn-secondary"
                        pendingLabel="…"
                        disabled={index === stages.length - 1}
                      >
                        ลง
                      </PendingSubmitButton>
                    </form>
                    <form action={deleteStage}>
                      <input type="hidden" name="stageId" value={stage.id} />
                      <PendingSubmitButton
                        className="kpi-leads-btn-secondary"
                        pendingLabel="กำลังลบ…"
                        disabled={leadCount > 0 || stages.length <= 1}
                        title={
                          leadCount > 0
                            ? "ย้ายลีดออกจากขั้นนี้ก่อนจึงจะลบได้"
                            : stages.length <= 1
                              ? "ต้องเหลืออย่างน้อย 1 ขั้น"
                              : "ลบขั้นนี้"
                        }
                      >
                        ลบ
                      </PendingSubmitButton>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section id="note-templates" className="crm-settings-panel" aria-labelledby="crm-settings-templates-heading">
        <div className="crm-settings-panel-head">
          <div>
            <h2 id="crm-settings-templates-heading">แม่แบบบันทึก / follow-up</h2>
            <p>ใช้ซ้ำในหน้ารายละเอียดลีด — ลดการพิมพ์ข้อความซ้ำ</p>
          </div>
        </div>
        <form className="crm-settings-feedback-form" action={saveNoteTemplate}>
          <label className="crm-settings-field">
            <span>
              ชื่อแม่แบบ <span className="crm-required">*</span>
            </span>
            <input className="crm-field" name="title" required aria-required="true" />
          </label>
          <label className="crm-settings-field crm-settings-feedback-body">
            <span>
              เนื้อหา <span className="crm-required">*</span>
            </span>
            <textarea className="crm-field" name="body" rows={3} required aria-required="true" />
          </label>
          <PendingSubmitButton className="kpi-button crm-users-primary" pendingLabel="กำลังบันทึก…">
            บันทึกแม่แบบ
          </PendingSubmitButton>
        </form>
        {noteTemplates.length === 0 ? (
          <EmptyState title="ยังไม่มีแม่แบบ" body="เพิ่มแม่แบบด้านบน" compact />
        ) : (
          <ul className="crm-settings-feedback-list">
            {noteTemplates.map((item) => (
              <li key={item.id} className="crm-settings-feedback-item">
                <div className="crm-settings-feedback-main">
                  <strong>{item.title}</strong>
                  <p>{item.body}</p>
                </div>
                <form action={deleteNoteTemplate}>
                  <input type="hidden" name="templateId" value={item.id} />
                  <PendingSubmitButton className="kpi-leads-btn-secondary" pendingLabel="…">
                    ลบ
                  </PendingSubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {manageLeadAutomation ? (
        <section id="sales-targets" className="crm-settings-panel" aria-labelledby="crm-settings-targets-heading">
          <div className="crm-settings-panel-head">
            <div>
              <h2 id="crm-settings-targets-heading">เป้าขายและทีม</h2>
              <p>ตั้งทีมขายและเป้าตัวชี้วัด — แสดงผลเทียบจริงในหน้ารายงานลีด</p>
            </div>
            <Link className="kpi-leads-btn-secondary" href="/dashboard/leads/reports">
              เปิดรายงาน
            </Link>
          </div>
          <ReportsAdminPanel
            staff={staff.map((s) => ({ id: s.id, name: s.name }))}
            teams={teams}
            defaultFrom={monthStartYmd}
            defaultTo={todayYmd}
          />
        </section>
      ) : null}

      {manageLeadAutomation ? (
        <section id="reminder-rules" className="crm-settings-panel" aria-labelledby="crm-settings-reminders-heading">
          <div className="crm-settings-panel-head">
            <div>
              <h2 id="crm-settings-reminders-heading">กฎเตือนลีดเงียบ</h2>
              <p>สร้างงานติดตามให้เจ้าของลีดเมื่อไม่มีการติดต่อตามจำนวนวันที่ตั้ง</p>
            </div>
            <form action={runStaleLeadReminders}>
              <PendingSubmitButton className="kpi-leads-btn-secondary" pendingLabel="กำลังรัน…">
                รันตอนนี้
              </PendingSubmitButton>
            </form>
          </div>
          <form className="crm-settings-feedback-form" action={upsertReminderRule}>
            <label className="crm-settings-field">
              <span>ชื่อกฎ</span>
              <input className="crm-field" name="name" defaultValue="เตือนลีดเงียบ" required />
            </label>
            <label className="crm-settings-field">
              <span>จำนวนวันไม่มีกิจกรรม</span>
              <input className="crm-field" name="staleDays" type="number" min={1} max={90} defaultValue={7} required />
            </label>
            <label className="crm-settings-check">
              <input type="checkbox" name="enabled" value="1" defaultChecked />
              <span>เปิดใช้</span>
            </label>
            <label className="crm-settings-check">
              <input type="checkbox" name="createTask" value="1" defaultChecked />
              <span>สร้างงานเตือนให้เจ้าของ</span>
            </label>
            <label className="crm-settings-check">
              <input type="checkbox" name="notifyOwner" value="1" defaultChecked />
              <span>แจ้งเจ้าของ (เมื่อมีอีเมล/SMTP)</span>
            </label>
            <PendingSubmitButton className="kpi-button crm-users-primary" pendingLabel="กำลังบันทึก…">
              บันทึกกฎ
            </PendingSubmitButton>
          </form>
          {reminderRules.length === 0 ? (
            <EmptyState title="ยังไม่มีกฎ" body="บันทึกกฎด้านบนแล้วกดรันเมื่อต้องการ" compact />
          ) : (
            <ul className="crm-settings-feedback-list">
              {reminderRules.map((rule) => (
                <li key={rule.id} className="crm-settings-feedback-item">
                  <div className="crm-settings-feedback-main">
                    <strong>
                      {rule.name} · {rule.staleDays} วัน {rule.enabled ? "(เปิด)" : "(ปิด)"}
                    </strong>
                    <p>
                      รันล่าสุด:{" "}
                      {rule.lastRunAt ? formatThaiDateTime(rule.lastRunAt) : "ยังไม่เคยรัน"}
                    </p>
                  </div>
                  <form action={upsertReminderRule}>
                    <input type="hidden" name="ruleId" value={rule.id} />
                    <input type="hidden" name="name" value={rule.name} />
                    <input type="hidden" name="staleDays" value={String(rule.staleDays)} />
                    <input type="hidden" name="enabled" value={rule.enabled ? "0" : "1"} />
                    <input type="hidden" name="createTask" value={rule.createTask ? "1" : "0"} />
                    <input type="hidden" name="notifyOwner" value={rule.notifyOwner ? "1" : "0"} />
                    <PendingSubmitButton className="kpi-leads-btn-secondary" pendingLabel="…">
                      {rule.enabled ? "ปิด" : "เปิด"}
                    </PendingSubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
