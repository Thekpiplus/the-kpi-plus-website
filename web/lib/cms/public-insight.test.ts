import assert from "node:assert/strict";
import test from "node:test";
import { loadHandoff } from "../handoff";
import { estimateInsightReadingMinutes, insightBody, insightBySlug, relatedInsights } from "../insights";
import { parseCmsBody } from "./body";
import { documentToInsight, mergeCmsInsightPost, publicInsightReadingMinutes } from "./public";
import type { CmsDocumentRow } from "./types";

function cmsDoc(overrides: Partial<CmsDocumentRow> = {}): CmsDocumentRow {
  return {
    id: "cms-ota",
    kind: "insight",
    title: "OTA คืออะไร? โรงแรมใช้เพิ่มยอดจองอย่างไรให้คุ้มค่า (อัปเดต 2569)",
    slug: "what-is-ota",
    locale: "th",
    status: "published",
    template: "",
    excerpt: "OTA คือช่องทางจองโรงแรมออนไลน์",
    body: JSON.stringify([
      { type: "h1", text: "OTA คืออะไร?" },
      { type: "h2", text: "OTA ทำงานอย่างไร" },
      { type: "p", text: "ลูกค้าค้นหา เปรียบเทียบ และจองผ่านเว็บไซต์หรือแอปของตัวแทนท่องเที่ยวออนไลน์ ".repeat(40) },
    ]),
    featuredImage: "",
    imageAlt: "",
    category: "การจองตรง",
    tags: "",
    author: "",
    seoTitle: "",
    metaDescription: "",
    canonical: "",
    ogImage: "",
    noindex: false,
    showInMenu: false,
    menu: "",
    menuLabel: "",
    menuParent: "",
    menuPosition: 0,
    publishedAt: new Date("2026-08-31T00:00:00Z"),
    scheduledAt: null,
    trashedAt: null,
    updatedBy: "",
    createdAt: new Date("2026-08-31T00:00:00Z"),
    updatedAt: new Date("2026-12-17T00:00:00Z"),
    ...overrides,
  };
}

test("known insight listings keep editorial dates and localized copy", () => {
  const fallback = insightBySlug("what-is-ota");
  assert.ok(fallback);
  const post = documentToInsight(cmsDoc());
  assert.equal(post.publishedAt, fallback.publishedAt);
  assert.equal(post.updatedAt, fallback.updatedAt);
  assert.equal(post.title.en, fallback.title.en);
  assert.equal(post.excerpt.en, fallback.excerpt.en);
  assert.equal(post.category.en, fallback.category.en);
  assert.equal(
    post.readingTimeMinutes,
    estimateInsightReadingMinutes(insightBody(parseCmsBody(cmsDoc().body))),
  );
  assert.equal(post.coverImage, fallback.coverImage);
});

test("listing reading time matches the public article body", () => {
  const fallback = insightBySlug("what-is-ota");
  assert.ok(fallback);
  const thaiMinutes = publicInsightReadingMinutes(fallback, "th");
  const englishMinutes = publicInsightReadingMinutes(fallback, "en");
  assert.equal(thaiMinutes, estimateInsightReadingMinutes(insightBody(loadHandoff("/insights/what-is-ota"))));
  assert.equal(englishMinutes, estimateInsightReadingMinutes(insightBody(loadHandoff("/en/insights/what-is-ota"))));
  assert.ok(thaiMinutes >= 10);
});

test("merge keeps static English listing fields when CMS copy is Thai-only", () => {
  const fallback = insightBySlug("what-is-ota");
  assert.ok(fallback);
  const cms = documentToInsight(cmsDoc());
  const merged = mergeCmsInsightPost(
    {
      ...cms,
      title: { th: cms.title.th, en: cms.title.th, ru: cms.title.th, zh: cms.title.th },
      publishedAt: "2026-08-31",
    },
    fallback,
  );
  assert.equal(merged.title.en, fallback.title.en);
  assert.equal(merged.publishedAt, fallback.publishedAt);
  assert.equal(merged.readingTimeMinutes, cms.readingTimeMinutes);
});

test("related insights skip the current article even when CMS id differs from slug", () => {
  const fallback = insightBySlug("hotel-revenue-meetings-that-lead-to-decisions");
  assert.ok(fallback);
  const related = relatedInsights(
    {
      ...fallback,
      id: "cms-uuid",
      relatedArticleIds: [
        "hotel-revenue-meetings-that-lead-to-decisions",
        "hotel-technology-adoption-commercial-project",
      ],
    },
    4,
  );
  assert.equal(
    related.some((post) => post.slug === "hotel-revenue-meetings-that-lead-to-decisions"),
    false,
  );
  assert.equal(related[0]?.slug, "hotel-technology-adoption-commercial-project");
});

test("consecutive duplicate paragraphs are dropped from CMS bodies", () => {
  const blocks = parseCmsBody(
    JSON.stringify([
      { type: "h2", text: "ควรเริ่มจากตรงไหน" },
      { type: "p", text: "เริ่มจากตรวจคำค้นที่เกี่ยวข้อง" },
      { type: "p", text: "เริ่มจากตรวจคำค้นที่เกี่ยวข้อง" },
    ]),
  );
  assert.equal(blocks.filter((block) => block.type === "p").length, 1);
});
