import { insightBySlug } from "@/lib/insights";
import { loadHandoff, type HandoffBlock } from "@/lib/handoff";
import { prisma } from "@/lib/crm/db";
import { parseCmsBody } from "./body";

export function looksLikeSerializedCmsDump(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("[{") && /"type"\s*:/.test(trimmed)) return true;
  if (trimmed.startsWith("{") && /"kind"\s*:|"type"\s*:|"version"\s*:/.test(trimmed)) return true;
  return false;
}

function jsonParseFailed(raw: string) {
  const trimmed = raw.trim();
  if (!(trimmed.startsWith("[") || trimmed.startsWith("{"))) return false;
  try {
    JSON.parse(trimmed);
    return false;
  } catch {
    return true;
  }
}

/** True when a CMS insight body is truncated JSON or a dumped block array, not article copy. */
export function cmsInsightBodyLooksBroken(raw: string | null | undefined, markdownBlocks?: HandoffBlock[]) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return true;
  if (jsonParseFailed(trimmed)) return true;
  const blocks = parseCmsBody(trimmed);
  if (blocks.some((block) => block.type === "p" && looksLikeSerializedCmsDump(block.text))) return true;
  if (markdownBlocks?.some((block) => block.type === "h2") && !blocks.some((block) => block.type === "h2")) {
    if (trimmed.length <= 500) return true;
  }
  return false;
}

export function markdownInsightBlocks(slug: string) {
  const post = insightBySlug(slug);
  if (!post) return [] as HandoffBlock[];
  try {
    return loadHandoff(post.href);
  } catch {
    return [] as HandoffBlock[];
  }
}

export function restoredInsightBodyFromMarkdown(slug: string) {
  const blocks = markdownInsightBlocks(slug);
  if (!blocks.length) return "";
  return JSON.stringify(blocks);
}

let restoreJob: Promise<number> | null = null;

/** After widening `CmsDocument.body`, rewrite truncated insight JSON from the markdown source files. */
export async function restoreTruncatedInsightBodies() {
  if (!restoreJob) {
    restoreJob = restoreTruncatedInsightBodiesOnce().catch((error) => {
      restoreJob = null;
      throw error;
    });
  }
  return restoreJob;
}

async function restoreTruncatedInsightBodiesOnce() {
  const db = prisma();
  const rows = await db.$queryRawUnsafe<Array<{ id: string; slug: string; body: string; template: string }>>(
    "SELECT `id`, `slug`, `body`, `template` FROM `CmsDocument` WHERE `kind` = 'insight' AND `locale` = 'th' AND `trashedAt` IS NULL",
  );
  let restored = 0;
  for (const row of rows) {
    const slug = String(row.slug ?? "");
    const post = insightBySlug(slug);
    if (!post) continue;
    // Structured Hotel Marketing bodies are repaired by the public markdown fallback;
    // rewriting them as a handoff array would break the CMS editor.
    if (slug === "hotel-marketing" || String(row.template ?? "") === "hotel-marketing") continue;
    const markdownBlocks = markdownInsightBlocks(slug);
    if (!cmsInsightBodyLooksBroken(String(row.body ?? ""), markdownBlocks)) continue;
    const nextBody = restoredInsightBodyFromMarkdown(slug);
    if (!nextBody || nextBody.length < 200) continue;
    await db.$executeRawUnsafe(
      "UPDATE `CmsDocument` SET `body` = ?, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `id` = ?",
      nextBody,
      row.id,
    );
    restored += 1;
  }
  return restored;
}
