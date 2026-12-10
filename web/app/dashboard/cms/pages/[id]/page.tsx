import Link from "next/link";
import { notFound } from "next/navigation";
import { CmsDocumentForm } from "@/components/cms/CmsDocumentForm";
import { B2bPageEditor } from "@/components/cms/B2bPageEditor";
import { ReservationsPageEditor } from "@/components/cms/ReservationsPageEditor";
import { RevenuePageEditor } from "@/components/cms/RevenuePageEditor";
import { ConfirmDeleteButton } from "@/components/crm/ui/ConfirmDeleteButton";
import { PageHeader } from "@/components/crm/ui/PageHeader";
import { trashDocument } from "@/lib/cms/actions";
import { editorStateForDocument, saveRevenuePage } from "@/lib/cms/revenue-page-actions";
import { isRevenuePageDocument } from "@/lib/cms/revenue-page";
import {
  editorStateForReservationsDocument,
  saveReservationsPage,
} from "@/lib/cms/reservations-page-actions";
import { isReservationsPageDocument } from "@/lib/cms/reservations-page";
import { editorStateForB2bDocument, saveB2bPage } from "@/lib/cms/b2b-page-actions";
import { isB2bPageDocument } from "@/lib/cms/b2b-page";
import { GoogleAdsPageEditor } from "@/components/cms/GoogleAdsPageEditor";
import { editorStateForGoogleAdsDocument, saveGoogleAdsPage } from "@/lib/cms/google-ads-page-actions";
import { isGoogleAdsPageDocument } from "@/lib/cms/google-ads-page";
import { MetaAdsPageEditor } from "@/components/cms/MetaAdsPageEditor";
import { editorStateForMetaAdsDocument, saveMetaAdsPage } from "@/lib/cms/meta-ads-page-actions";
import { isMetaAdsPageDocument } from "@/lib/cms/meta-ads-page";
import { HotelSeoPageEditor } from "@/components/cms/HotelSeoPageEditor";
import { editorStateForHotelSeoDocument, saveHotelSeoPage } from "@/lib/cms/hotel-seo-page-actions";
import { isHotelSeoPageDocument } from "@/lib/cms/hotel-seo-page";
import { HotelWebsitePageEditor } from "@/components/cms/HotelWebsitePageEditor";
import { duplicateHotelWebsitePageToLocale, editorStateForHotelWebsiteDocument, saveHotelWebsitePage } from "@/lib/cms/hotel-website-page-actions";
import { isHotelWebsitePageDocument } from "@/lib/cms/hotel-website-page";
import { HotelDirectBookingsPageEditor } from "@/components/cms/HotelDirectBookingsPageEditor";
import { duplicateDirectBookingPageToLocale, editorStateForDirectBookingDocument, saveDirectBookingPage } from "@/lib/cms/hotel-direct-bookings-page-actions";
import { isHotelDirectBookingsPageDocument } from "@/lib/cms/hotel-direct-bookings-page";
import { IndependentHotelPageEditor } from "@/components/cms/IndependentHotelPageEditor";
import { duplicateIndependentHotelPageToLocale, editorStateForIndependentHotelDocument, saveIndependentHotelPage } from "@/lib/cms/independent-hotel-page-actions";
import { isIndependentHotelPageDocument } from "@/lib/cms/independent-hotel-page";
import { HotelSystemsPageEditor } from "@/components/cms/HotelSystemsPageEditor";
import { duplicateHotelSystemsPageToLocale, editorStateForHotelSystemsDocument, saveHotelSystemsPage } from "@/lib/cms/hotel-systems-page-actions";
import { isHotelSystemsPageDocument } from "@/lib/cms/hotel-systems-page";
import { HotelAiPageEditor } from "@/components/cms/HotelAiPageEditor";
import { duplicateHotelAiPageToLocale, editorStateForHotelAiDocument, saveHotelAiPage } from "@/lib/cms/hotel-ai-page-actions";
import { isHotelAiPageDocument } from "@/lib/cms/hotel-ai-page";
import { HotelTrainingPageEditor } from "@/components/cms/HotelTrainingPageEditor";
import { duplicateHotelTrainingPageToLocale, editorStateForHotelTrainingDocument, saveHotelTrainingPage } from "@/lib/cms/hotel-training-page-actions";
import { isHotelTrainingPageDocument } from "@/lib/cms/hotel-training-page";
import { SolutionsIndexPageEditor } from "@/components/cms/SolutionsIndexPageEditor";
import { duplicateSolutionsIndexPageToLocale, editorStateForSolutionsIndexDocument, saveSolutionsIndexPage } from "@/lib/cms/solutions-index-page-actions";
import { isSolutionsIndexPageDocument } from "@/lib/cms/solutions-index-page";
import { AboutPageEditor } from "@/components/cms/AboutPageEditor";
import { editorStateForAboutDocument } from "@/lib/cms/about-page-actions";
import { isAboutPageDocument } from "@/lib/cms/about-page";
import { CaseStudiesPageEditor } from "@/components/cms/CaseStudiesPageEditor";
import { editorStateForCaseStudiesPageDocument } from "@/lib/cms/case-studies-page-actions";
import { isCaseStudiesPageDocument } from "@/lib/cms/case-studies-page";
import { ApproachPageEditor } from "@/components/cms/ApproachPageEditor";
import { editorStateForApproachPageDocument } from "@/lib/cms/approach-page-actions";
import { isApproachPageDocument } from "@/lib/cms/approach-page";
import { ContactPageEditor } from "@/components/cms/ContactPageEditor";
import { editorStateForContactDocument } from "@/lib/cms/contact-page-actions";
import { isContactPageDocument } from "@/lib/cms/contact-page";
import { loadFaqEditorItems } from "@/lib/cms/faq-store";
import { documentById } from "@/lib/cms/queries";
import { documentPath } from "@/lib/cms/body";

export default async function EditCmsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string; tab?: string }>;
}) {
  const { id } = await params;
  const { error, saved, tab } = await searchParams;
  const document = await documentById(id);
  if (!document || document.kind !== "page") notFound();

  const path = documentPath(document);
  const revenue = isRevenuePageDocument(document);
  const reservations = isReservationsPageDocument(document);
  const b2b = isB2bPageDocument(document);
  const googleAds = isGoogleAdsPageDocument(document);
  const metaAds = isMetaAdsPageDocument(document);
  const hotelSeo = isHotelSeoPageDocument(document);
  const hotelWebsite = isHotelWebsitePageDocument(document);
  const hotelDirectBookings = isHotelDirectBookingsPageDocument(document);
  const independentHotel = isIndependentHotelPageDocument(document);
  const hotelSystems = isHotelSystemsPageDocument(document);
  const hotelAi = isHotelAiPageDocument(document);
  const hotelTraining = isHotelTrainingPageDocument(document);
  const solutionsIndex = isSolutionsIndexPageDocument(document);
  const contactPage = isContactPageDocument(document);
  const aboutPage = isAboutPageDocument(document);
  const caseStudiesPage = isCaseStudiesPageDocument(document);
  const approachPage = isApproachPageDocument(document);

  if (approachPage) {
    const hydrated = await editorStateForApproachPageDocument(id);
    if (!hydrated) notFound();
    const statusLabel =
      hydrated.status === "published" ? "เผยแพร่แล้ว" : hydrated.status === "scheduled" ? "ตั้งเวลา" : "ฉบับร่าง";
    return (
      <div className="crm-cms crm-cms-page-edit">
        <header className="crm-cms-edit-head">
          <nav className="crm-cms-edit-crumb" aria-label="เส้นทาง">
            <Link href="/dashboard/cms/pages">หน้าเว็บไซต์</Link>
            <span aria-hidden="true">/</span>
            <span>แก้ไขเนื้อหา</span>
          </nav>
          <div className="crm-cms-edit-head-row">
            <div className="crm-cms-edit-head-copy">
              <h1 className="crm-cms-edit-title">{hydrated.title}</h1>
              <p className="crm-cms-edit-path" title={path}>
                {path}
              </p>
            </div>
            <div className="crm-cms-edit-head-meta">
              <span className={`crm-cms-status-pill is-${hydrated.status}`}>{statusLabel}</span>
            </div>
          </div>
        </header>
        {saved ? (
          <p className="crm-users-alert is-ok" role="status">
            บันทึกแล้ว
          </p>
        ) : null}
        {error ? (
          <p className="crm-users-alert is-warn" role="alert">
            บันทึกไม่สำเร็จ
          </p>
        ) : null}
        <ApproachPageEditor initial={hydrated} initialTab={tab} pagePath={path} />
      </div>
    );
  }

  if (caseStudiesPage) {
    const hydrated = await editorStateForCaseStudiesPageDocument(id);
    if (!hydrated) notFound();
    const statusLabel =
      hydrated.status === "published" ? "เผยแพร่แล้ว" : hydrated.status === "scheduled" ? "ตั้งเวลา" : "ฉบับร่าง";
    return (
      <div className="crm-cms crm-cms-page-edit">
        <header className="crm-cms-edit-head">
          <nav className="crm-cms-edit-crumb" aria-label="เส้นทาง">
            <Link href="/dashboard/cms/case-studies">ผลงานลูกค้า</Link>
            <span aria-hidden="true">/</span>
            <span>แก้ไขหน้าเว็บ</span>
          </nav>
          <div className="crm-cms-edit-head-row">
            <div className="crm-cms-edit-head-copy">
              <h1 className="crm-cms-edit-title">{hydrated.title}</h1>
              <p className="crm-cms-edit-path" title={path}>
                {path}
              </p>
            </div>
            <div className="crm-cms-edit-head-meta">
              <span className={`crm-cms-status-pill is-${hydrated.status}`}>{statusLabel}</span>
            </div>
          </div>
        </header>
        {saved ? (
          <p className="crm-users-alert is-ok" role="status">
            บันทึกแล้ว
          </p>
        ) : null}
        {error ? (
          <p className="crm-users-alert is-warn" role="alert">
            บันทึกไม่สำเร็จ
          </p>
        ) : null}
        <CaseStudiesPageEditor initial={hydrated} initialTab={tab} pagePath={path} />
      </div>
    );
  }

  if (aboutPage) {
    const hydrated = await editorStateForAboutDocument(id);
    if (!hydrated) notFound();
    const statusLabel =
      hydrated.status === "published" ? "เผยแพร่แล้ว" : hydrated.status === "scheduled" ? "ตั้งเวลา" : "ฉบับร่าง";
    return (
      <div className="crm-cms crm-cms-page-edit">
        <header className="crm-cms-edit-head">
          <nav className="crm-cms-edit-crumb" aria-label="เส้นทาง">
            <Link href="/dashboard/cms/pages">หน้าเว็บไซต์</Link>
            <span aria-hidden="true">/</span>
            <span>แก้ไขเนื้อหา</span>
          </nav>
          <div className="crm-cms-edit-head-row">
            <div className="crm-cms-edit-head-copy">
              <h1 className="crm-cms-edit-title">{hydrated.title}</h1>
              <p className="crm-cms-edit-path" title={path}>
                {path}
              </p>
            </div>
            <div className="crm-cms-edit-head-meta">
              <span className={`crm-cms-status-pill is-${hydrated.status}`}>{statusLabel}</span>
            </div>
          </div>
        </header>
        {saved ? (
          <p className="crm-users-alert is-ok" role="status">
            บันทึกแล้ว
          </p>
        ) : null}
        {error ? (
          <p className="crm-users-alert is-warn" role="alert">
            บันทึกไม่สำเร็จ
          </p>
        ) : null}
        <AboutPageEditor initial={hydrated} initialTab={tab} pagePath={path} />
      </div>
    );
  }

  if (contactPage) {
    const hydrated = await editorStateForContactDocument(id);
    if (!hydrated) notFound();
    const statusLabel =
      hydrated.status === "published" ? "เผยแพร่แล้ว" : hydrated.status === "scheduled" ? "ตั้งเวลา" : "ฉบับร่าง";
    return (
      <div className="crm-cms crm-cms-page-edit">
        <header className="crm-cms-edit-head">
          <nav className="crm-cms-edit-crumb" aria-label="เส้นทาง">
            <Link href="/dashboard/cms/pages">หน้าเว็บไซต์</Link>
            <span aria-hidden="true">/</span>
            <span>ติดต่อเรา</span>
          </nav>
          <div className="crm-cms-edit-head-row">
            <div className="crm-cms-edit-head-copy">
              <h1 className="crm-cms-edit-title">{hydrated.title || "ติดต่อเรา"}</h1>
              <p className="crm-cms-edit-path" title={path}>
                {path}
              </p>
            </div>
            <div className="crm-cms-edit-head-meta">
              <span className={`crm-cms-status-pill is-${hydrated.status}`}>{statusLabel}</span>
            </div>
          </div>
        </header>
        {saved ? (
          <p className="crm-users-alert is-ok" role="status">
            บันทึกแล้ว
          </p>
        ) : null}
        {error ? (
          <p className="crm-users-alert is-warn" role="alert">
            บันทึกไม่สำเร็จ
          </p>
        ) : null}
        <ContactPageEditor initial={hydrated} initialTab={tab} pagePath={path} />
      </div>
    );
  }

  if (solutionsIndex) {
    const hydrated = await editorStateForSolutionsIndexDocument(id);
    if (!hydrated) notFound();
    const statusLabel =
      hydrated.document.status === "published"
        ? "เผยแพร่แล้ว"
        : hydrated.document.status === "scheduled"
          ? "ตั้งเวลา"
          : "ฉบับร่าง";
    return (
      <div className="crm-cms crm-cms-page-edit">
        <header className="crm-cms-edit-head">
          <nav className="crm-cms-edit-crumb" aria-label="เส้นทาง">
            <Link href="/dashboard/cms/pages">หน้าเว็บไซต์</Link>
            <span aria-hidden="true">/</span>
            <span>บริการ</span>
          </nav>
          <div className="crm-cms-edit-head-row">
            <div className="crm-cms-edit-head-copy">
              <h1 className="crm-cms-edit-title">{hydrated.document.title}</h1>
              <p className="crm-cms-edit-path" title={path}>
                {path}
              </p>
            </div>
            <div className="crm-cms-edit-head-meta">
              <span className={`crm-cms-status-pill is-${hydrated.document.status}`}>{statusLabel}</span>
            </div>
          </div>
        </header>
        {saved ? (
          <p className="crm-users-alert is-ok" role="status">
            บันทึกแล้ว
          </p>
        ) : null}
        {error ? (
          <p className="crm-users-alert is-warn" role="alert">
            บันทึกไม่สำเร็จ
          </p>
        ) : null}
        <SolutionsIndexPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveSolutionsIndexPage}
          duplicateAction={duplicateSolutionsIndexPageToLocale}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
          locales={hydrated.locales}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (googleAds) {
    const hydrated = await editorStateForGoogleAdsDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <GoogleAdsPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveGoogleAdsPage}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (hotelTraining) {
    const hydrated = await editorStateForHotelTrainingDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <HotelTrainingPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveHotelTrainingPage}
          duplicateAction={duplicateHotelTrainingPageToLocale}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
          locales={hydrated.locales}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (hotelAi) {
    const hydrated = await editorStateForHotelAiDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <HotelAiPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveHotelAiPage}
          duplicateAction={duplicateHotelAiPageToLocale}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
          locales={hydrated.locales}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (hotelSystems) {
    const hydrated = await editorStateForHotelSystemsDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <HotelSystemsPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveHotelSystemsPage}
          duplicateAction={duplicateHotelSystemsPageToLocale}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
          locales={hydrated.locales}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (independentHotel) {
    const hydrated = await editorStateForIndependentHotelDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <IndependentHotelPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveIndependentHotelPage}
          duplicateAction={duplicateIndependentHotelPageToLocale}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
          locales={hydrated.locales}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (hotelDirectBookings) {
    const hydrated = await editorStateForDirectBookingDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <HotelDirectBookingsPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveDirectBookingPage}
          duplicateAction={duplicateDirectBookingPageToLocale}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
          locales={hydrated.locales}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (hotelWebsite) {
    const hydrated = await editorStateForHotelWebsiteDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <HotelWebsitePageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveHotelWebsitePage}
          duplicateAction={duplicateHotelWebsitePageToLocale}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
          locales={hydrated.locales}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (hotelSeo) {
    const hydrated = await editorStateForHotelSeoDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <HotelSeoPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveHotelSeoPage}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (metaAds) {
    const hydrated = await editorStateForMetaAdsDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <MetaAdsPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveMetaAdsPage}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (b2b) {
    const hydrated = await editorStateForB2bDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <B2bPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveB2bPage}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (reservations) {
    const hydrated = await editorStateForReservationsDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <ReservationsPageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveReservationsPage}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  if (revenue) {
    const hydrated = await editorStateForDocument(id);
    if (!hydrated) notFound();
    return (
      <div className="crm-cms">
        <PageHeader
          eyebrow="Content Management"
          title={hydrated.document.title}
          description={path}
          actions={
            <div className="crm-cms-actions">
              <Link href="/dashboard/cms" className="crm-users-secondary">
                ← หน้าเพจทั้งหมด
              </Link>
              <Link href={`/dashboard/cms/pages/${hydrated.document.id}/preview`} className="crm-users-secondary">
                ดูตัวอย่าง
              </Link>
            </div>
          }
        />
        <RevenuePageEditor
          initial={hydrated.state}
          notice={saved === "1" ? "บันทึกแล้ว" : undefined}
          error={error}
          saveAction={saveRevenuePage}
          updatedAt={hydrated.document.updatedAt.toISOString()}
          initialTab={tab}
          previewHref={`/dashboard/cms/pages/${hydrated.document.id}/preview`}
          publicHref={path}
        />
        <div className="crm-cms-editor-danger">
          <div>
            <p>ลบหน้าเพจ</p>
            <span>ย้ายเข้าถังขยะ หน้าสาธารณะจะกลับไปใช้เนื้อหาในโค้ด</span>
          </div>
          <ConfirmDeleteButton
            action={trashDocument}
            fields={{ id: hydrated.document.id, returnTo: "/dashboard/cms" }}
            itemName={hydrated.document.title}
            eyebrow="Content"
            title="ย้ายเข้าถังขยะ"
            message={`ยืนยันย้าย “${hydrated.document.title}” เข้าถังขยะ?`}
            buttonLabel="ลบหน้าเพจ"
            confirmLabel="ลบหน้าเพจ"
            className="kpi-button crm-users-delete-btn"
          />
        </div>
      </div>
    );
  }

  const faqState = await loadFaqEditorItems(path);

  return (
    <div className="crm-cms">
      <PageHeader
        eyebrow="Content Management"
        title={document.title}
        description={path}
        actions={
          <div className="crm-cms-actions">
            <Link href="/dashboard/cms" className="crm-users-secondary">
              ← หน้าเพจทั้งหมด
            </Link>
            {document.status === "published" ? (
              <a href={path} className="crm-users-secondary" target="_blank" rel="noreferrer">
                เปิดดู
              </a>
            ) : null}
          </div>
        }
      />
      <CmsDocumentForm
        kind="page"
        document={document}
        error={error}
        saved={saved === "1"}
        faq={{ route: path, items: faqState.items, source: faqState.source }}
      />
      <div className="crm-cms-editor-danger">
        <div>
          <p>ลบหน้าเพจ</p>
          <span>ย้ายเข้าถังขยะ หน้านี้จะไม่แสดงบนเว็บ</span>
        </div>
        <ConfirmDeleteButton
          action={trashDocument}
          fields={{ id: document.id, returnTo: "/dashboard/cms" }}
          itemName={document.title}
          eyebrow="Content"
          title="ย้ายเข้าถังขยะ"
          message={`ยืนยันย้าย “${document.title}” เข้าถังขยะ?`}
          buttonLabel="ลบหน้าเพจ"
          confirmLabel="ลบหน้าเพจ"
          className="kpi-button crm-users-delete-btn"
        />
      </div>
    </div>
  );
}
