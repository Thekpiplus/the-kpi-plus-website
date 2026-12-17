import { estimateMarkdownTokens, markdownForPath } from "@/lib/agent/site";

type Params = { slug?: string[] };

function pathFromSlug(slug?: string[]) {
  if (!slug?.length) return "/";
  return `/${slug.join("/")}`;
}

export async function GET(_request: Request, context: { params: Promise<Params> }) {
  const { slug } = await context.params;
  const page = markdownForPath(pathFromSlug(slug));
  return new Response(page.body, {
    status: page.status,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      Vary: "Accept",
      "x-markdown-tokens": String(estimateMarkdownTokens(page.body)),
      Link: '</llms.txt>; rel="describedby"; type="text/plain"',
    },
  });
}
