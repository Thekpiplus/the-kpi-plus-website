import { notFound, permanentRedirect, redirect } from "next/navigation";
import { CmsDocumentView } from "@/components/CmsDocumentView";
import { InsightArticle } from "@/components/InsightArticle";
import { matchCmsRedirect } from "@/lib/cms/files";
import { isHotelMarketingCmsBody, parseHotelMarketingInsightBody } from "@/lib/cms/hotel-marketing-insight";
import {
  hotelMarketingBlocksFromContent,
  hotelMarketingContentIsRenderable,
  hotelMarketingInsightPostFromContent,
  hotelMarketingMetadata,
} from "@/lib/cms/hotel-marketing-insight-public";
import { cmsInsightBodyLooksBroken, markdownInsightBlocks } from "@/lib/cms/insight-body";
import { cmsInsightBySlug, cmsMetadata, isCmsPageLive } from "@/lib/cms/public";
import { insightDocumentBySlug } from "@/lib/cms/queries";
import { loadHandoff } from "@/lib/handoff";
import { insightBySlug, insightPosts, insightUpdatedAt, isPublishedInsight } from "@/lib/insights";
import { existingPublicSrc } from "@/lib/insights-media";
import { metadataFor, pageByRoute } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Params = { slug: string };

export function generateStaticParams() {
  return insightPosts
    .filter((post) => isPublishedInsight(post) && post.href.startsWith("/insights/"))
    .map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const stored = await insightDocumentBySlug(slug);
  if (stored?.trashedAt) return {};
  if (stored && !isCmsPageLive(stored)) return {};
  const cms = stored && isCmsPageLive(stored) ? stored : await cmsInsightBySlug(slug);
  if (cms && isCmsPageLive(cms)) {
    // Structured Hotel Marketing documents carry their SEO fields inside the JSON body.
    if (isHotelMarketingCmsBody(cms.body)) {
      const content = parseHotelMarketingInsightBody(cms.body);
      if (content) {
        const blocks = hotelMarketingBlocksFromContent(content, "th");
        if (hotelMarketingContentIsRenderable(content, blocks)) {
          return hotelMarketingMetadata(content, cms);
        }
        // Corrupt CMS → fall through to markdown SEO below.
      }
    } else if (!cmsInsightBodyLooksBroken(cms.body, markdownInsightBlocks(slug))) {
      return cmsMetadata(cms);
    }
  }
  const post = insightBySlug(slug);
  const route = `/insights/${slug}`;
  if (post && isPublishedInsight(post) && pageByRoute.has(route)) {
    return metadataFor(route, {
      type: "article",
      published: post.publishedAt,
      modified: insightUpdatedAt(post) || undefined,
      image: existingPublicSrc(post.coverImage) || undefined,
      imageAlt: post.coverImageAlt,
    });
  }
  return {};
}

export default async function InsightPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const post = insightBySlug(slug);
  const route = `/insights/${slug}`;
  const hit = matchCmsRedirect(route);
  if (hit) {
    if (hit.statusCode === 302) redirect(hit.toPath);
    permanentRedirect(hit.toPath);
  }
  const stored = await insightDocumentBySlug(slug);
  if (stored?.trashedAt) notFound();
  if (stored && !isCmsPageLive(stored)) notFound();
  // Structured Hotel Marketing documents store JSON, not markdown blocks: render them with the CMS-driven article.
  if (stored && isCmsPageLive(stored) && isHotelMarketingCmsBody(stored.body)) {
    const content = parseHotelMarketingInsightBody(stored.body);
    if (content) {
      const cmsBlocks = hotelMarketingBlocksFromContent(content, "th");
      if (hotelMarketingContentIsRenderable(content, cmsBlocks)) {
        const cmsPost = hotelMarketingInsightPostFromContent(content, stored);
        return <InsightArticle post={cmsPost} blocks={cmsBlocks} locale="th" marketingCms={content} />;
      }
      // Corrupt / empty CMS bodies (e.g. handoff JSON dumped into summaryCallout) fall through to markdown.
    }
  } else if (stored && isCmsPageLive(stored) && !cmsInsightBodyLooksBroken(stored.body, markdownInsightBlocks(slug))) {
    return <CmsDocumentView doc={stored} />;
  }
  if (post && post.href === route && isPublishedInsight(post)) {
    return <InsightArticle post={post} blocks={loadHandoff(route)} locale="th" />;
  }
  const cms = await cmsInsightBySlug(slug);
  if (cms && isCmsPageLive(cms) && !cmsInsightBodyLooksBroken(cms.body, markdownInsightBlocks(slug))) {
    return <CmsDocumentView doc={cms} />;
  }
  notFound();
}
