import { loadHandoff, type HandoffBlock } from "@/lib/handoff";
import {
  estimateInsightReadingMinutes,
  insightBody,
  insightBySlug,
  insightPosts,
  isPublishedInsight,
  type InsightPost,
} from "@/lib/insights";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { existingPublicSrc, parseInsightImageMeta } from "@/lib/insights-media";
import { SITE, barePath, localeFromPath, type Locale } from "@/lib/seo";
import { documentPath, parseCmsBody } from "./body";
import {
  hotelMarketingBlocksFromContent,
  hotelMarketingContentIsRenderable,
  hotelMarketingInsightPostFromContent,
} from "./hotel-marketing-insight-public";
import { isHotelMarketingCmsBody, parseHotelMarketingInsightBody } from "./hotel-marketing-insight";
import { cmsInsightBodyLooksBroken } from "./insight-body";
import { pageDocumentBySlug, publishedDocumentByPath, publishedDocuments } from "./queries";
import type { CmsDocumentRow } from "./types";

function publicFileExists(src: string) {
  try {
    return existsSync(join(process.cwd(), "public", src.replace(/^\//, "")));
  } catch {
    return false;
  }
}

function dedicatedInsightCover(src: string | undefined | null) {
  const next = usableInsightCover(src);
  return next.startsWith("/images/blog/") ? next : "";
}

function usableInsightCover(src: string | undefined | null) {
  const raw = src?.trim() ?? "";
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  const next = raw.startsWith("/") ? raw : `/${raw}`;
  if (publicFileExists(next)) return next;
  const webp = next.replace(/\.jpe?g$/i, ".webp");
  if (webp !== next && publicFileExists(webp)) return webp;
  return existingPublicSrc(next, { allowReused: true }) && publicFileExists(next) ? next : "";
}

function markdownInsightBlocks(slug: string): HandoffBlock[] {
  try {
    return loadHandoff(`/insights/${slug}`);
  } catch {
    return [];
  }
}

function localizedCopy(
  thValue: string,
  fallback: Record<Locale, string> | undefined,
  cmsLocale: string,
): Record<Locale, string> {
  const th = thValue.trim() || fallback?.th || "";
  const en = fallback?.en?.trim() || (cmsLocale === "en" ? thValue.trim() : "") || fallback?.en || "";
  return {
    th,
    en,
    ru: fallback?.ru?.trim() || en,
    zh: fallback?.zh?.trim() || en,
  };
}

function englishInsightBlocks(slug: string): HandoffBlock[] {
  try {
    return loadHandoff(`/en/insights/${slug}`);
  } catch {
    return [];
  }
}

function articleReadingMinutes(blocks: HandoffBlock[], fallback = 1) {
  return estimateInsightReadingMinutes(insightBody(blocks)) || fallback;
}

/** Same reading-time source as the public article page for this locale. */
export function publicInsightReadingMinutes(
  post: Pick<InsightPost, "slug" | "content" | "readingTimeMinutes">,
  locale: Locale = "th",
) {
  if (locale !== "th") {
    const english = englishInsightBlocks(post.slug);
    if (english.length) return articleReadingMinutes(english, post.readingTimeMinutes || 1);
  }
  const markdown = markdownInsightBlocks(post.slug);
  const body = post.content?.trim() ?? "";
  if (body && isHotelMarketingCmsBody(body)) {
    const content = parseHotelMarketingInsightBody(body);
    if (content?.readingTimeMinutes) return content.readingTimeMinutes;
    if (content) {
      const blocks = hotelMarketingBlocksFromContent(content, "th");
      if (hotelMarketingContentIsRenderable(content, blocks)) {
        return articleReadingMinutes(blocks, post.readingTimeMinutes || 1);
      }
    }
  } else if (body && !cmsInsightBodyLooksBroken(body, markdown)) {
    return articleReadingMinutes(parseCmsBody(body), post.readingTimeMinutes || 1);
  }
  if (markdown.length) return articleReadingMinutes(markdown, post.readingTimeMinutes || 1);
  return post.readingTimeMinutes || 1;
}

function listingReadingMinutes(doc: CmsDocumentRow, fallback?: InsightPost) {
  return publicInsightReadingMinutes(
    {
      slug: doc.slug,
      content: doc.body,
      readingTimeMinutes: fallback?.readingTimeMinutes || 1,
    },
    "th",
  );
}

export function mergeCmsInsightPost(cms: InsightPost, fallback?: InsightPost | null): InsightPost {
  if (!fallback) return cms;
  const cmsCover = dedicatedInsightCover(cms.coverImage) || (!fallback.coverImage?.startsWith("/images/blog/") ? usableInsightCover(cms.coverImage) : "");
  return {
    ...fallback,
    ...cms,
    id: fallback.id,
    publishedAt: fallback.publishedAt,
    updatedAt: fallback.updatedAt,
    readingTimeMinutes: cms.readingTimeMinutes || fallback.readingTimeMinutes,
    title: {
      th: cms.title.th || fallback.title.th,
      en: fallback.title.en || cms.title.en,
      ru: fallback.title.ru || fallback.title.en || cms.title.ru,
      zh: fallback.title.zh || fallback.title.en || cms.title.zh,
    },
    excerpt: {
      th: cms.excerpt.th || fallback.excerpt.th,
      en: fallback.excerpt.en || cms.excerpt.en,
      ru: fallback.excerpt.ru || fallback.excerpt.en || cms.excerpt.ru,
      zh: fallback.excerpt.zh || fallback.excerpt.en || cms.excerpt.zh,
    },
    category: {
      th: cms.category.th || fallback.category.th,
      en: fallback.category.en || cms.category.en,
      ru: fallback.category.ru || fallback.category.en || cms.category.ru,
      zh: fallback.category.zh || fallback.category.en || cms.category.zh,
    },
    coverImage: cmsCover || fallback.coverImage || "",
    coverImageAlt: cmsCover ? cms.coverImageAlt?.trim() || fallback.coverImageAlt || "" : fallback.coverImageAlt || cms.coverImageAlt || "",
    coverImageFit: cmsCover ? cms.coverImageFit ?? fallback.coverImageFit : fallback.coverImageFit,
    coverImageStatus: cmsCover ? cms.coverImageStatus : fallback.coverImageStatus,
    coverImagePosition: cms.coverImagePosition ?? fallback.coverImagePosition,
    sampleVisual: cmsCover ? cms.sampleVisual : fallback.sampleVisual,
  };
}

export function documentToInsight(doc: CmsDocumentRow): InsightPost {
  const fallback = insightBySlug(doc.slug);
  if (isHotelMarketingCmsBody(doc.body)) {
    const content = parseHotelMarketingInsightBody(doc.body);
    if (content) {
      return mergeCmsInsightPost(
        { ...hotelMarketingInsightPostFromContent(content, doc), content: doc.body },
        fallback,
      );
    }
  }
  const href = documentPath(doc);
  const cmsPublishedAt = (doc.publishedAt ?? doc.createdAt).toISOString().slice(0, 10);
  const cmsUpdatedAt = doc.updatedAt.toISOString().slice(0, 10);
  const publishedAt = fallback?.publishedAt || cmsPublishedAt;
  const updatedAt = fallback?.updatedAt || (cmsUpdatedAt !== publishedAt ? cmsUpdatedAt : undefined);
  const title = localizedCopy(doc.title, fallback?.title, doc.locale);
  const excerpt = localizedCopy(doc.excerpt || doc.metaDescription || doc.title, fallback?.excerpt, doc.locale);
  const category = localizedCopy(doc.category || fallback?.category.th || "บทความ", fallback?.category, doc.locale);
  const cmsCover =
    dedicatedInsightCover(doc.featuredImage) ||
    (!fallback?.coverImage?.startsWith("/images/blog/") ? usableInsightCover(doc.featuredImage) : "");
  const coverImage = cmsCover || fallback?.coverImage || "";
  const media = parseInsightImageMeta(doc.tags);
  // Explicit CMS cover should render as a real asset even if status was left on Placeholder.
  const coverImageStatus = cmsCover
    ? media.imageStatus === "placeholder"
      ? "real"
      : media.imageStatus
    : fallback?.coverImageStatus ?? media.imageStatus;
  return {
    id: fallback?.id || doc.slug || doc.id,
    slug: doc.slug,
    href,
    publishedAt,
    updatedAt: updatedAt && updatedAt !== publishedAt ? updatedAt : undefined,
    readingTimeMinutes: listingReadingMinutes(doc, fallback),
    coverImage,
    coverImageAlt: cmsCover ? doc.imageAlt || doc.title : fallback?.coverImageAlt || doc.imageAlt || doc.title,
    coverImageFit: media.imageFit,
    coverImageStatus,
    authorName: doc.author?.trim() || fallback?.authorName,
    authorRole: media.authorRole,
    reviewerName: media.reviewerName,
    sources: media.sources ?? fallback?.sources,
    relatedArticleIds: media.relatedArticleIds ?? fallback?.relatedArticleIds,
    isFeatured: media.isFeatured ?? fallback?.isFeatured,
    isPublished: isCmsPageLive(doc),
    sampleVisual: cmsCover
      ? !coverImage && (media.imageStatus === "sample" || media.imageStatus === "placeholder")
      : fallback?.sampleVisual ?? (!coverImage && (media.imageStatus === "sample" || media.imageStatus === "placeholder")),
    content: doc.body,
    category,
    title,
    excerpt,
  };
}

export async function cmsInsightPosts() {
  const docs = await publishedDocuments("insight").catch(() => []);
  return docs.filter((doc) => doc.locale === "th" || doc.slug).map(documentToInsight);
}

export async function allInsightPosts() {
  const extra = await cmsInsightPosts();
  const bySlug = new Map(insightPosts.map((post) => [post.slug, post]));
  for (const post of extra) bySlug.set(post.slug, mergeCmsInsightPost(post, bySlug.get(post.slug)));
  return [...bySlug.values()].filter(isPublishedInsight);
}

export function isCmsPageLive(doc: CmsDocumentRow) {
  if (doc.trashedAt) return false;
  if (doc.status === "published") return true;
  if (doc.status === "scheduled" && doc.scheduledAt && doc.scheduledAt <= new Date()) return true;
  return false;
}

export async function storedPageByPath(pathname: string) {
  const locale = localeFromPath(pathname);
  const bare = barePath(pathname);
  const slug = bare === "/" ? "" : bare.replace(/^\//, "");
  const doc = await pageDocumentBySlug(slug, locale).catch(() => null);
  // Include trashed docs so public routes can 404 instead of falling back to code pages.
  if (doc) return doc;
  if (slug === "about-us") {
    // About page copy is edited once (TH document) and localized in the body for all languages.
    return (
      (await pageDocumentBySlug("about-us", "th").catch(() => null)) ||
      (await pageDocumentBySlug("about", locale).catch(() => null)) ||
      (await pageDocumentBySlug("about", "th").catch(() => null))
    );
  }
  if (slug === "contact-us") {
    // Contact page copy is edited once (TH document) and localized in the body for all languages.
    return (
      (await pageDocumentBySlug("contact-us", "th").catch(() => null)) ||
      (await pageDocumentBySlug("contact", locale).catch(() => null)) ||
      (await pageDocumentBySlug("contact", "th").catch(() => null))
    );
  }
  return null;
}

export async function cmsPageByPath(pathname: string) {
  const doc = await publishedDocumentByPath(pathname).catch(() => null);
  if (!doc || doc.kind !== "page") return null;
  return doc;
}

export async function cmsInsightBySlug(slug: string) {
  const docs = await publishedDocuments("insight").catch(() => []);
  return docs.find((doc) => doc.slug === slug) ?? null;
}

export function cmsMetadata(doc: CmsDocumentRow) {
  const route = documentPath(doc);
  const title = doc.seoTitle || doc.title;
  const description = doc.metaDescription || doc.excerpt;
  const canonical = (doc.canonical || `${SITE}${route}`)
    .replace(/\/about$/, "/about-us")
    .replace(/\/contact$/, "/contact-us");
  const image =
    existingPublicSrc(doc.ogImage, { allowReused: true }) ||
    existingPublicSrc(doc.featuredImage, { allowReused: true });
  return {
    title,
    description,
    robots: {
      index: !doc.noindex,
      follow: !doc.noindex,
    },
    alternates: { canonical },
    openGraph: {
      type: doc.kind === "insight" ? ("article" as const) : ("website" as const),
      title,
      description,
      url: canonical,
      images: image ? [{ url: image.startsWith("http") ? image : `${SITE}${image}` }] : undefined,
    },
  };
}
