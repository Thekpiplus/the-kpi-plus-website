import Link from "next/link";
import { PageHeader } from "@/components/crm/ui/PageHeader";
import { saveGlobals } from "@/lib/cms/actions";
import { getSetting } from "@/lib/cms/queries";
import { parseSiteGlobals } from "@/lib/company-public";
import { SITE } from "@/lib/seo";

export default async function CmsGlobalsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  const row = await getSetting("site");
  const value = parseSiteGlobals(row?.value);
  const updatedLabel = row?.updatedAt
    ? new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(
        row.updatedAt instanceof Date ? row.updatedAt : new Date(row.updatedAt),
      )
    : null;

  return (
    <div className="crm-cms crm-cms-globals">
      <PageHeader
        eyebrow="Content Management"
        title="ตั้งค่าเว็บ"
        description="ค่าทั้งไซต์ที่ใช้ร่วมกัน — ฟอร์มติดต่อและเครื่องคิดเลขยังทำงานในโค้ดตามเดิม"
        actions={
          <div className="crm-cms-actions">
            <Link href="/dashboard/cms" className="crm-users-secondary">
              หน้าเพจทั้งหมด
            </Link>
          </div>
        }
      />

      {saved === "1" ? (
        <p className="crm-users-alert is-ok" role="status">
          บันทึกการตั้งค่าแล้ว
        </p>
      ) : null}

      <div className="crm-cms-globals-layout">
        <section className="crm-cms-globals-main">
          <div className="crm-cms-globals-panel-head">
            <div>
              <p className="crm-cms-globals-kicker">ทั่วไป</p>
              <h2>ข้อมูลไซต์</h2>
              <p>โดเมน canonical รูปแชร์เริ่มต้น และข้อความสั้นของแบรนด์</p>
            </div>
            {updatedLabel ? <p className="crm-cms-globals-updated">อัปเดตล่าสุด {updatedLabel}</p> : null}
          </div>

          <form action={saveGlobals} className="crm-cms-globals-form">
            <label className="crm-cms-field">
              <span>โดเมน canonical</span>
              <input
                className="crm-field"
                name="canonicalHost"
                defaultValue={value.canonicalHost || SITE}
                placeholder="https://thekpiplus.com"
              />
              <small>ใช้เป็นฐานของ canonical / Open Graph เมื่อหน้าไม่ได้กำหนดเอง</small>
            </label>

            <label className="crm-cms-field">
              <span>รูป OG เริ่มต้น</span>
              <input
                className="crm-field"
                name="defaultOg"
                defaultValue={value.defaultOg}
                placeholder="/media/..."
              />
              <small>พาธรูปจากคลังสื่อ เช่น /media/cms/share.jpg</small>
            </label>

            <label className="crm-cms-field">
              <span>ข้อความสั้นของบริษัท</span>
              <textarea
                className="crm-area crm-cms-globals-site-line"
                name="siteLine"
                defaultValue={value.siteLine}
                rows={5}
                placeholder="สั้น ๆ ใช้อธิบายแบรนด์หรือแท็กไลน์ทั้งไซต์"
              />
            </label>

            <div className="crm-cms-globals-panel-head">
              <div>
                <p className="crm-cms-globals-kicker">Tracking</p>
                <h2>Google Tag Manager</h2>
                <p>
                  ใส่ Container ID ครั้งเดียวที่นี่ — ระบบจะฉีด GTM ให้ทุกหน้าเว็บอัตโนมัติ
                  (Consent Mode ทำงานกับคุกกี้วิเคราะห์ตามที่ผู้เข้าชมอนุญาต)
                </p>
              </div>
            </div>

            <label className="crm-cms-field">
              <span>GTM Container ID</span>
              <input
                className="crm-field"
                name="gtmContainerId"
                defaultValue={value.gtmContainerId || ""}
                placeholder="GTM-XXXXXXX"
                autoComplete="off"
                spellCheck={false}
              />
              <small>
                ตัวอย่าง <code>GTM-ABC1234</code> — ติดตั้ง GA4 / Ads / Pixel ภายใน GTM ไม่ต้องแปะโค้ดทีละหน้า
                {value.gtmContainerId ? " · กำลังใช้บนทุกหน้าสาธารณะ" : ""}
              </small>
            </label>

            <label className="crm-cms-field">
              <span>GA4 Property ID</span>
              <input
                className="crm-field"
                name="ga4PropertyId"
                defaultValue={value.ga4PropertyId || ""}
                placeholder="123456789"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
              />
              <small>
                ตัวเลขจาก GA4 Admin → Property settings (ไม่ใช่รหัส <code>G-…</code>) — ใช้ที่หน้า{" "}
                <Link href="/dashboard/cms/analytics">Website Analytics</Link>
                {value.ga4PropertyId ? ` · ตั้งแล้ว: ${value.ga4PropertyId}` : ""}
              </small>
            </label>

            <div className="crm-cms-globals-panel-head">
              <div>
                <p className="crm-cms-globals-kicker">ติดต่อ</p>
                <h2>ย้ายไปหน้าข้อมูลติดต่อ</h2>
                <p>เบอร์ อีเมล ที่อยู่ WhatsApp แผนที่ และรูปสถานที่ จัดการได้ที่หน้าข้อมูลติดต่อ โดยไม่ต้องแก้โค้ด</p>
              </div>
            </div>
            <p>
              <Link href="/dashboard/cms/contacts" className="kpi-button">
                เปิดข้อมูลติดต่อ
              </Link>
            </p>

            <div className="crm-cms-globals-form-actions">
              <button className="kpi-button" type="submit">
                บันทึกการตั้งค่า
              </button>
              <Link href="/dashboard/cms/media" className="crm-users-secondary">
                เปิดคลังสื่อ
              </Link>
            </div>
          </form>
        </section>

        <aside className="crm-cms-globals-side">
          <section className="crm-cms-globals-card">
            <p className="crm-cms-globals-kicker">ภาพรวม</p>
            <h2>สิ่งที่ตั้งค่านี้ควบคุม</h2>
            <ul className="crm-cms-globals-points">
              <li>
                <strong>Canonical host</strong>
                <span>ฐาน URL สำหรับ SEO ทั้งไซต์</span>
              </li>
              <li>
                <strong>Default OG</strong>
                <span>รูปแชร์เมื่อหน้าไม่มี og:image ของตัวเอง</span>
              </li>
              <li>
                <strong>Site line</strong>
                <span>ข้อความสั้นของบริษัทสำหรับใช้ร่วมกัน</span>
              </li>
              <li>
                <strong>Google Tag Manager</strong>
                <span>ฉีด Container เดียวให้ทุกหน้า — จัดการแท็กใน GTM</span>
              </li>
              <li>
                <strong>GA4 Property ID</strong>
                <span>
                  ดึงรายงานเข้า{" "}
                  <Link href="/dashboard/cms/analytics">Website Analytics</Link>
                </span>
              </li>
            </ul>
          </section>

          <section className="crm-cms-globals-card">
            <p className="crm-cms-globals-kicker">ยังอยู่ในโค้ด</p>
            <h2>ฟอร์มและเครื่องมือ</h2>
            <p className="crm-cms-globals-card-body">
              ฟอร์มบนหน้าโซลูชันยังอยู่ในโค้ด และเครื่องคิดเลขคำนวณในเบราว์เซอร์ ไม่มี backend ปลอม ข้อมูลติดต่ออยู่ที่หน้าข้อมูลติดต่อ
            </p>
            <div className="crm-cms-globals-links">
              <Link href="/dashboard/cms/pages" className="crm-users-secondary">
                หน้าจาก CMS
              </Link>
              <Link href="/dashboard/cms/redirects" className="crm-users-secondary">
                Redirect
              </Link>
            </div>
          </section>

          <section className="crm-cms-globals-card is-soft">
            <p className="crm-cms-globals-kicker">ทางลัด</p>
            <h2>จัดการเนื้อหา</h2>
            <div className="crm-cms-globals-links is-stack">
              <Link href="/dashboard/cms">หน้าเพจทั้งหมด</Link>
              <Link href="/dashboard/cms/contacts">ข้อมูลติดต่อ</Link>
              <Link href="/dashboard/cms/insights">บทความ</Link>
              <Link href="/dashboard/cms/media">สื่อ/ไฟล์รูปภาพ</Link>
              <Link href="/dashboard/cms/trash">ถังขยะ</Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
