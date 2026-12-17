import { SOLUTION_SLUGS } from "@/lib/solution-slugs";
import { pageByRoute, SITE } from "@/lib/seo";
import { contactDetails } from "./markdown";

function link(route: string, note?: string) {
  const page = pageByRoute.get(route);
  const href = `${SITE}${route === "/" ? "/" : route}`;
  const title = page?.title ?? route;
  return note ? `- [${title}](${href}): ${note}` : `- [${title}](${href})`;
}

export function llmsTxt() {
  const contact = contactDetails();
  const solutionLinks = SOLUTION_SLUGS.map((slug) => link(`/solutions/${slug}`)).join("\n");
  const toolRoutes = [
    "/tools",
    "/tools/hotel-budget-calculator",
    "/tools/hotel-profit-calculator",
    "/tools/ota-commission-calculator",
    "/tools/revpar-calculator",
    "/tools/hotel-vat-service-charge-calculator",
    "/tools/hotel-searchability-check",
    "/tools/hotel-review-link",
  ];

  return `# The KPI Plus

> The KPI Plus is a hospitality performance and growth partner based in Phuket, Thailand. The team helps independent hotels improve revenue, demand, direct booking, technology, and the way commercial teams work. Thai is the default language. English, Russian, and Traditional Chinese pages live under /en, /ru, and /zh.

Base URL: ${SITE}/

The KPI Plus Co., Ltd. works with hotel owners, executives, and commercial teams across Thailand. Start with a hotel performance audit when you need a clearer view of revenue, channels, and next actions.

Contact: ${contact.email} · ${contact.phones.join(" · ")}
Office: ${contact.address}

Agents can request any public page with \`Accept: text/markdown\`. A public read-only MCP server is available at ${SITE}/mcp.

## Key pages

${link("/", "Thai homepage")}
${link("/en", "English homepage")}
${link("/ru", "Russian homepage")}
${link("/zh", "Traditional Chinese homepage")}
${link("/about-us")}
${link("/approach")}
${link("/solutions")}
${link("/insights")}
${link("/case-studies")}
${link("/tools")}
${link("/audit", "Hotel performance audit request")}
${link("/contact-us")}
${link("/partner")}

## English pages

${link("/en/about-us")}
${link("/en/approach")}
${link("/en/solutions")}
${link("/en/insights")}
${link("/en/case-studies")}
${link("/en/contact-us")}
${link("/en/audit")}

## Solutions

${solutionLinks}

## Tools

${toolRoutes.map((route) => link(route)).join("\n")}

## Optional

${link("/privacy")}
${link("/cookies")}
- [Insights RSS](${SITE}/insights/rss.xml)
- [Sitemap](${SITE}/sitemap.xml)
- [MCP server card](${SITE}/.well-known/mcp/server-card.json)
- [MCP endpoint](${SITE}/mcp)
`;
}
