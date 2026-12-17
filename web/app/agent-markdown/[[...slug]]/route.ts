import { agentLinkHeader } from "@/lib/agents/http";
import { markdownResponse } from "@/lib/agents/markdown";
import { normalizePublicPath } from "@/lib/agents/paths";

export const dynamic = "force-dynamic";

function pathFromSlug(slug: string[] | undefined) {
  if (!slug?.length || (slug.length === 1 && slug[0] === "index")) return "/";
  return normalizePublicPath(`/${slug.join("/")}`);
}

export async function GET(_request: Request, context: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await context.params;
  const path = pathFromSlug(slug);
  const response = markdownResponse(path);
  response.headers.set("Link", agentLinkHeader(path));
  return response;
}

export async function HEAD(request: Request, context: { params: Promise<{ slug?: string[] }> }) {
  return GET(request, context);
}
