import Link from "next/link";
import { CrmPageHeading, CrmStatCardTop } from "@/components/crm/ui/CrmHeading";
import { documentPath } from "@/lib/cms/body";
import { cmsOverview, countTrashedDocuments, listDocuments, listRecentDocuments } from "@/lib/cms/queries";
import { formatCmsDate } from "@/lib/cms/page-rows";
import { lockedPageList } from "@/lib/cms/locked";

function kindLabel(kind: string) {
  return kind === "insight" ? "บทความ" : "หน้าเว็บ";
}

function statusLabel(status: string) {
  if (status === "draft") return "ฉบับร่าง";
  if (status === "scheduled") return "ตั้งเวลา";
  if (status === "published") return "เผยแพร่แล้ว";
  return status;
}

const SHORTCUTS = [
  { href: "/dashboard/cms/pages", label: "หน้าเว็บไซต์", hint: "ค้นหาและแก้ไขหน้า" },
  { href: "/dashboard/cms/insights", label: "บทความ", hint: "จัดลำดับและเผยแพร่" },
  { href: "/dashboard/cms/solutions", label: "บริการ", hint: "หน้า /solutions" },
  { href: "/dashboard/cms/case-studies-page", label: "หน้าผลงาน", hint: "Chrome หน้า /case-studies" },
  { href: "/dashboard/cms/approach", label: "แนวทางของเรา", hint: "หน้า /approach" },
  { href: "/dashboard/cms/revenue", label: "Revenue & Commercial", hint: "หน้า /solutions/revenue-commercial-management" },
  { href: "/dashboard/cms/reservations", label: "Reservations", hint: "หน้า /solutions/outsourced-hotel-reservations" },
  { href: "/dashboard/cms/b2b", label: "B2B Agent Sales", hint: "หน้า /solutions/b2b-agent-sales" },
  { href: "/dashboard/cms/google-ads", label: "Google Ads", hint: "หน้า /solutions/google-ads-management" },
  { href: "/dashboard/cms/meta-ads", label: "Meta Ads", hint: "หน้า /solutions/meta-ads-management" },
  { href: "/dashboard/cms/hotel-seo", label: "Hotel SEO", hint: "หน้า /solutions/hotel-seo-google-maps-ai-search" },
  { href: "/dashboard/cms/hotel-website", label: "Hotel Website", hint: "หน้า /solutions/hotel-website-design" },
  { href: "/dashboard/cms/hotel-direct-bookings", label: "Direct Bookings", hint: "หน้า /solutions/hotel-direct-bookings" },
  { href: "/dashboard/cms/independent-hotel", label: "Independent Hotel", hint: "หน้า /solutions/independent-hotel-management" },
  { href: "/dashboard/cms/hotel-systems", label: "Hotel Systems", hint: "หน้า /solutions/hotel-systems-implementation" },
  { href: "/dashboard/cms/hotel-ai", label: "Hotel AI", hint: "หน้า /solutions/hotel-ai-automation" },
  { href: "/dashboard/cms/hotel-training", label: "Hotel Training", hint: "หน้า /solutions/hotel-training-team-development" },
  { href: "/dashboard/cms/menus", label: "เมนูเว็บ", hint: "Header / Footer" },
  { href: "/dashboard/cms/media", label: "คลังไฟล์", hint: "รูปและสื่อ" },
  { href: "/dashboard/cms/seo", label: "SEO", hint: "Title และ Redirect" },
  { href: "/dashboard/cms/analytics", label: "Analytics", hint: "GA4 หน้าเพจ · ประเทศ" },
  { href: "/dashboard/cms/globals", label: "ตั้งค่าเว็บ", hint: "โดเมน · OG · GTM · GA4" },
] as const;

export default async function CmsOverviewPage() {
  const [overview, recent, trashed, pages, insights] = await Promise.all([
    cmsOverview(),
    listRecentDocuments(6),
    countTrashedDocuments(),
    listDocuments("page"),
    listDocuments("insight"),
  ]);
  const sitePages = lockedPageList().filter((page) => page.language === "th").length;
  const totalPages = overview.pages + sitePages;
  const missingSeo =
    pages.filter((doc) => !doc.seoTitle?.trim() || !doc.metaDescription?.trim()).length +
    insights.filter((doc) => !doc.seoTitle?.trim() || !doc.metaDescription?.trim()).length;
  const needsReview = overview.drafts + missingSeo;

  return (
    <div className="crm-cms crm-cms-overview">
      <header className="crm-cms-overview-head">
        <div>
          <p className="crm-cms-overview-kicker">Content Management</p>
          <CrmPageHeading
            title="ภาพรวมเนื้อหาเว็บไซต์"
            description="สรุปสถานะเนื้อหาจากข้อมูลจริง และทางลัดไปแก้ไขหรือสร้างรายการใหม่"
            icon="home"
            href="/dashboard/cms"
            titleClassName="crm-cms-overview-title"
            descriptionClassName="crm-cms-overview-desc"
          />
        </div>
        <div className="crm-cms-overview-head-actions">
          <Link href="/dashboard/cms/pages/new" className="kpi-button">
            เพิ่มหน้าใหม่
          </Link>
          <Link href="/dashboard/cms/insights/new" className="crm-users-secondary">
            เพิ่มบทความ
          </Link>
        </div>
      </header>

      <section className="crm-dash-summary crm-cms-summary" aria-label="สรุป CMS">
        <div className="crm-dash-stats crm-cms-overview-stats" role="list">
          <Link href="/dashboard/cms/pages" className="crm-dash-stat is-cms" role="listitem">
            <CrmStatCardTop label="หน้าเว็บไซต์" icon="pages" tone="sky" labelClassName="crm-dash-stat-label" />
            <strong className="crm-dash-stat-value">{totalPages}</strong>
            <span className="crm-dash-stat-hint">
              CMS {overview.pages} · โค้ด {sitePages}
            </span>
          </Link>
          <Link href="/dashboard/cms/pages?status=draft" className="crm-dash-stat is-partners" role="listitem">
            <CrmStatCardTop label="ฉบับร่าง" icon="folder" tone="amber" labelClassName="crm-dash-stat-label" />
            <strong className="crm-dash-stat-value">{overview.drafts}</strong>
            <span className="crm-dash-stat-hint">รอเผยแพร่</span>
          </Link>
          <Link href="/dashboard/cms/insights" className="crm-dash-stat is-today" role="listitem">
            <CrmStatCardTop label="บทความ / ข่าว" icon="article" tone="brand" labelClassName="crm-dash-stat-label" />
            <strong className="crm-dash-stat-value">{overview.insights}</strong>
            <span className="crm-dash-stat-hint">เผยแพร่แล้ว {overview.publishedInsights}</span>
          </Link>
          <Link href="/dashboard/cms/seo" className="crm-dash-stat is-overdue" role="listitem">
            <CrmStatCardTop label="ต้องตรวจสอบ" icon="search" tone="rose" labelClassName="crm-dash-stat-label" />
            <strong className="crm-dash-stat-value">{needsReview}</strong>
            <span className="crm-dash-stat-hint">
              SEO ไม่ครบ {missingSeo} · ถังขยะ {trashed}
            </span>
          </Link>
        </div>
      </section>

      <div className="crm-cms-overview-body">
        <section className="crm-cms-overview-main" aria-labelledby="cms-recent-heading">
          <div className="crm-cms-overview-section-head">
            <div>
              <h2 id="cms-recent-heading" className="crm-cms-overview-section-title">
                แก้ไขล่าสุด
              </h2>
              <p className="crm-cms-overview-section-desc">6 รายการล่าสุดจากฐานข้อมูล CMS</p>
            </div>
            <Link href="/dashboard/cms/pages" className="crm-cms-overview-all-link">
              ดูทั้งหมด
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="crm-cms-overview-empty">
              <p>ยังไม่มีเอกสารใน CMS</p>
              <div className="crm-cms-overview-empty-actions">
                <Link href="/dashboard/cms/pages/new" className="kpi-button">
                  เพิ่มหน้าใหม่
                </Link>
                <Link href="/dashboard/cms/insights/new" className="crm-users-secondary">
                  เพิ่มบทความ
                </Link>
              </div>
            </div>
          ) : (
            <ul className="crm-cms-recent-list">
              {recent.map((doc) => {
                const href =
                  doc.kind === "insight" ? `/dashboard/cms/insights/${doc.id}` : `/dashboard/cms/pages/${doc.id}`;
                const updatedAt = doc.updatedAt instanceof Date ? doc.updatedAt : new Date(doc.updatedAt);
                const path = documentPath(doc);
                return (
                  <li key={doc.id} className="crm-cms-recent-item">
                    <div className="crm-cms-recent-main">
                      <Link href={href} className="crm-cms-recent-title" title={doc.title}>
                        {doc.title}
                      </Link>
                      <p className="crm-cms-recent-path" title={path}>
                        {path}
                      </p>
                    </div>
                    <div className="crm-cms-recent-meta">
                      <span className="crm-cms-recent-kind">{kindLabel(doc.kind)}</span>
                      <span className={`crm-cms-status-pill is-${doc.status}`}>{statusLabel(doc.status)}</span>
                      <time className="crm-cms-recent-time" dateTime={updatedAt.toISOString()}>
                        {formatCmsDate(updatedAt)}
                      </time>
                      <span className="crm-cms-recent-user" title={doc.updatedBy?.trim() || undefined}>
                        {doc.updatedBy?.trim() || "—"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="crm-cms-overview-side" aria-labelledby="cms-shortcuts-heading">
          <div className="crm-cms-overview-section-head">
            <div>
              <h2 id="cms-shortcuts-heading" className="crm-cms-overview-section-title">
                ทางลัด
              </h2>
              <p className="crm-cms-overview-section-desc">ไปยังส่วนที่ใช้บ่อย</p>
            </div>
          </div>
          <ul className="crm-cms-shortcut-grid">
            {SHORTCUTS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="crm-cms-shortcut-card">
                  <strong>{item.label}</strong>
                  <span>{item.hint}</span>
                </Link>
              </li>
            ))}
          </ul>
          {trashed > 0 ? (
            <p className="crm-cms-empty-note">
              <Link href="/dashboard/cms/trash" className="crm-cms-overview-all-link">
                เปิดถังขยะ ({trashed})
              </Link>
            </p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
