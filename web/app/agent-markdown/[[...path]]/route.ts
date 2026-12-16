import { HOMEPAGE_LINK_HEADER, markdownTokenCount } from "@/lib/agents/http";
import { pageMarkdown } from "@/lib/agents/markdown";

export const dynamic = "force-dynamic";

type Params = { path?: string[] };

function routeFromParams(path?: string[]) {
  if (!path?.length) return "/";
  return `/${path.join("/")}`;
}

export async function GET(_request: Request, context: { params: Promise<Params> }) {
  const { path } = await context.params;
  const page = pageMarkdown(routeFromParams(path));
  if (!page) {
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(page.markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      Vary: "Accept",
      Link: HOMEPAGE_LINK_HEADER,
      "X-Markdown-Tokens": String(markdownTokenCount(page.markdown)),
    },
  });
}
