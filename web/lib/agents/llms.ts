import { COMPANY } from "@/lib/company";
import { SITE, pageByRoute } from "@/lib/seo";

const KEY_ROUTES = [
  "/",
  "/en",
  "/ru",
  "/zh",
  "/solutions",
  "/approach",
  "/insights",
  "/case-studies",
  "/about-us",
  "/contact-us",
  "/tools",
  "/privacy",
  "/solutions/revenue-commercial-management",
  "/solutions/outsourced-hotel-reservations",
  "/solutions/b2b-agent-sales",
  "/solutions/google-ads-management",
  "/solutions/meta-ads-management",
  "/solutions/hotel-seo-google-maps-ai-search",
  "/solutions/hotel-website-design",
  "/solutions/hotel-direct-bookings",
  "/solutions/independent-hotel-management",
  "/solutions/hotel-systems-implementation",
  "/solutions/hotel-ai-automation",
  "/solutions/hotel-training-team-development",
] as const;

function linkFor(route: string) {
  const page = pageByRoute.get(route);
  const href = route === "/" ? "/" : route;
  const title = page?.title ?? route;
  const note = page?.description ? `: ${page.description}` : "";
  return `- [${title}](${href})${note}`;
}

export function llmsTxt() {
  const main = KEY_ROUTES.filter((route) => route === "/" || pageByRoute.has(route)).map(linkFor);
  return `# The KPI Plus

> Hospitality performance and growth partner based in Phuket. The KPI Plus helps independent hotels improve revenue, demand, direct booking, technology, and day-to-day commercial work.

Base URL: ${SITE}/

The KPI Plus Co., Ltd. works with hotel owners and commercial teams in Thailand. Thai is the default language. English, Russian, and Traditional Chinese use \`/en\`, \`/ru\`, and \`/zh\`. Request any public page with \`Accept: text/markdown\` to receive a Markdown representation.

Contact: ${COMPANY.email} · ${COMPANY.phones.map((item) => item.display).join(" · ")} · ${COMPANY.addressEn}

Agents can also use the public MCP server at ${SITE}/mcp. Discovery metadata is published at ${SITE}/.well-known/mcp/server-card.json.

## Pages

${main.join("\n")}

## Agent resources

- [llms.txt](/llms.txt): This file
- [MCP Server Card](/.well-known/mcp/server-card.json): MCP discovery metadata
- [MCP endpoint](/mcp): Streamable HTTP MCP server for public site tools
- [Sitemap](/sitemap.xml): Canonical URLs
- [Robots](/robots.txt): Crawl rules and Content-Signal preferences
`;
}
