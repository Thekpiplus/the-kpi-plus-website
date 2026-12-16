import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { blocksToMarkdown } from "@/lib/cms/body";
import { parseMain } from "@/lib/handoff";
import { homeCopy } from "@/lib/localized-ui";
import {
  SITE,
  localeFromPath,
  pageByRoute,
  pages,
  type Locale,
  type SeoEntry,
} from "@/lib/seo";

export const AGENT_CONTACT = {
  legalName: "The KPI Plus Co., Ltd.",
  legalNameTh: "บริษัท เดอะ เคพีไอ พลัส จำกัด",
  address: "58/15 E Chaofah Rd, Talat Nuea, Mueang Phuket, Phuket 83000, Thailand",
  phone: "+66 82 635 6266",
  email: "info@thekpiplus.com",
  taxId: "0835564008629",
} as const;

export const MCP_SERVER_NAME = "The KPI Plus";
export const MCP_SERVER_VERSION = "1.0.0";
export const MCP_ENDPOINT_PATH = "/mcp";

const PRIVATE_PREFIXES = ["/admin", "/dashboard", "/partners", "/crm", "/login", "/api", "/mcp"];
const CONTENT_ROOT = join(process.cwd(), "content", "pages");

export function normalizePath(pathname: string) {
  const raw = pathname.split("#")[0]?.split("?")[0] ?? pathname;
  if (!raw || raw === "/") return "/";
  const trimmed = raw.replace(/\/+$/, "");
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function isPrivatePath(pathname: string) {
  const path = normalizePath(pathname);
  return PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function isSkippableMarkdownPath(pathname: string) {
  const path = normalizePath(pathname);
  if (isPrivatePath(path)) return true;
  if (path === "/agent-markdown" || path.startsWith("/agent-markdown/")) return true;
  if (path.startsWith("/.well-known/")) return true;
  if (path === "/llms.txt" || path === "/robots.txt" || path === "/sitemap.xml") return true;
  if (/\.[a-z0-9]{2,8}$/i.test(path) && !path.endsWith(".md")) return true;
  return false;
}

function contentFileForRoute(route: string) {
  if (route.includes("..")) return null;
  if (route === "/") return join(CONTENT_ROOT, "index.md");
  return join(CONTENT_ROOT, `${route.replace(/^\//, "")}.md`);
}

function sectionBody(raw: string, heading: string) {
  const start = raw.indexOf(heading);
  if (start < 0) return "";
  const from = start + heading.length;
  const next = raw.slice(from).search(/\n### |\n## /);
  return next < 0 ? raw.slice(from) : raw.slice(from, from + next);
}

function pageMarkdownFromFile(route: string) {
  const file = contentFileForRoute(route);
  if (!file || !existsSync(file)) return null;
  try {
    const raw = readFileSync(file, "utf8");
    const section = sectionBody(raw, "### SECTION");
    const main = raw.split("### MAIN")[1]?.split("### FOOTER")[0] ?? "";
    const blocks = [...parseMain(section), ...parseMain(main || raw)];
    const markdown = blocksToMarkdown(blocks).trim();
    return markdown || null;
  } catch {
    return null;
  }
}

function homeMarkdown(locale: Locale) {
  const copy = homeCopy[locale];
  const lines = [
    `# ${copy.h1a} ${copy.h1b} ${copy.h1c}`.replace(/\s+/g, " ").trim(),
    "",
    copy.lead,
    "",
    copy.subline,
    "",
    ...copy.cards.flatMap(([title, body]) => [`## ${title}`, "", body, ""]),
    `## ${copy.problemTitle}`,
    "",
    copy.problemLead,
    "",
    ...copy.problems.map((item) => `- ${item}`),
    "",
    `## ${copy.pillarTitle}`,
    "",
    ...copy.pillars.flatMap(([num, title, body]) => [`### ${num} ${title}`, "", body, ""]),
    `## ${copy.stepTitle}`,
    "",
    ...copy.steps.flatMap(([num, title, body]) => [`### ${num} ${title}`, "", body, ""]),
    `## ${copy.metricTitle}`,
    "",
    copy.metricBody,
    "",
    `[${copy.audit}](${locale === "th" ? "/audit" : `/${locale}/audit`})`,
  ];
  return lines.join("\n").trim();
}

function seoIntro(page: SeoEntry | undefined, path: string) {
  if (!page) return "";
  return [`# ${page.title}`, "", page.description, "", `Canonical: ${page.canonical || `${SITE}${path === "/" ? "/" : path}`}`, ""].join(
    "\n",
  );
}

export function markdownForPath(pathname: string): { status: number; body: string; page?: SeoEntry } {
  const path = normalizePath(pathname);
  if (isPrivatePath(path) || path.includes("..")) {
    return { status: 404, body: "# Not found\n\nThis path is not a public page.\n" };
  }

  const page = pageByRoute.get(path);
  const fromFile = pageMarkdownFromFile(path);
  if (fromFile) {
    const body = `${seoIntro(page, path)}${fromFile}\n`;
    return { status: 200, body, page };
  }

  if (path === "/" || path === "/en" || path === "/ru" || path === "/zh") {
    const locale = localeFromPath(path);
    const body = `${seoIntro(page, path)}${homeMarkdown(locale)}\n`;
    return { status: 200, body, page };
  }

  if (page) {
    const alternates = page.alternates
      .map((item) => `- ${item.hreflang}: ${item.href}`)
      .join("\n");
    const body = [
      seoIntro(page, path).trim(),
      "",
      "A Markdown extract of the page body is not stored for this route. Use the canonical URL for the full page.",
      alternates ? `\nLanguage versions:\n${alternates}` : "",
      "",
    ].join("\n");
    return { status: 200, body, page };
  }

  return {
    status: 404,
    body: `# Not found\n\nNo public page exists at \`${path}\`.\n\nSee ${SITE}/llms.txt for the site overview.\n`,
  };
}

export function estimateMarkdownTokens(markdown: string) {
  return Math.max(1, Math.ceil(markdown.length / 4));
}

function linkLine(page: SeoEntry, note?: string) {
  const label = page.title.split("|")[0]?.trim() || page.route;
  const href = page.canonical || `${SITE}${page.route === "/" ? "/" : page.route}`;
  return note ? `- [${label}](${href}): ${note}` : `- [${label}](${href}): ${page.description}`;
}

function pagesFor(language: string, predicate: (page: SeoEntry) => boolean) {
  return pages.filter((page) => page.language === language && predicate(page));
}

export function buildLlmsTxt() {
  const thHome = pageByRoute.get("/");
  const keyRoutes = [
    "/",
    "/solutions",
    "/approach",
    "/about-us",
    "/case-studies",
    "/insights",
    "/contact-us",
    "/audit",
    "/tools",
    "/phuket-hotel-marketing",
  ];
  const guides = [
    "/hotel-revenue-management",
    "/hotel-digital-marketing",
    "/hotel-seo-local-search",
    "/hotel-website-conversion",
    "/hotel-technology-ai",
  ];

  const solutionPages = pagesFor("th", (page) => page.route.startsWith("/solutions/"));
  const insightPages = pagesFor("th", (page) => page.route.startsWith("/insights/"));

  const lines = [
    "# The KPI Plus",
    "",
    "> The KPI Plus is a Phuket-based hospitality performance partner. It helps independent hotels in Thailand improve revenue, demand, direct booking, technology, and the way hotel teams work.",
    "",
    `Base URL: ${SITE}/`,
    "",
    thHome?.description ?? "",
    "",
    "Thai is the default language and uses unprefixed URLs. English pages live under `/en`. Russian pages live under `/ru`. Traditional Chinese pages live under `/zh`.",
    "",
    "Request any public page with `Accept: text/markdown` to receive a Markdown representation of that page.",
    "",
    "## Contact",
    "",
    `- ${AGENT_CONTACT.legalName} (${AGENT_CONTACT.legalNameTh})`,
    `- ${AGENT_CONTACT.address}`,
    `- Phone: ${AGENT_CONTACT.phone}`,
    `- Email: ${AGENT_CONTACT.email}`,
    "",
    "## Start here",
    "",
    ...keyRoutes
      .map((route) => pageByRoute.get(route))
      .filter((page): page is SeoEntry => Boolean(page))
      .map((page) => linkLine(page)),
    "",
    "## Solutions",
    "",
    ...solutionPages.map((page) => linkLine(page)),
    "",
    "## Guides",
    "",
    ...guides
      .map((route) => pageByRoute.get(route))
      .filter((page): page is SeoEntry => Boolean(page))
      .map((page) => linkLine(page)),
    "",
    "## Insights",
    "",
    `- [Insights](${SITE}/insights): Articles for hotel owners, executives, and commercial teams.`,
    ...insightPages.map((page) => linkLine(page)),
    "",
    "## Languages",
    "",
    `- [English](${SITE}/en): English homepage and English versions of the main pages.`,
    `- [Русский](${SITE}/ru): Russian homepage and Russian versions of the main pages.`,
    `- [繁體中文](${SITE}/zh): Traditional Chinese homepage and Chinese versions of the main pages.`,
    "",
    "## Agents",
    "",
    `- [MCP server card](${SITE}/.well-known/mcp/server-card.json): Discovery document for the public MCP server.`,
    `- [MCP endpoint](${SITE}${MCP_ENDPOINT_PATH}): Streamable HTTP MCP endpoint with read-only site tools.`,
    `- [Sitemap](${SITE}/sitemap.xml): Canonical URLs for published pages.`,
    `- [Robots](${SITE}/robots.txt): Crawl rules and content-usage signals.`,
    "",
  ];

  return lines.join("\n");
}

export function publicPages(locale?: Locale) {
  return pages
    .filter((page) => !isPrivatePath(page.route))
    .filter((page) => (locale ? page.language === locale || (locale === "zh" && page.language === "zh-Hant") : true))
    .map((page) => ({
      route: page.route,
      language: page.language,
      title: page.title,
      description: page.description,
      url: page.canonical || `${SITE}${page.route === "/" ? "/" : page.route}`,
    }));
}

export function searchPublicPages(query: string, locale?: Locale) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return publicPages(locale).filter((page) => {
    const haystack = `${page.route} ${page.title} ${page.description}`.toLowerCase();
    return haystack.includes(needle);
  });
}

export function solutionPages(locale: Locale = "th") {
  const prefix = locale === "th" ? "/solutions/" : `/${locale}/solutions/`;
  return publicPages().filter((page) => page.route.startsWith(prefix));
}

export function mcpServerCard() {
  return {
    serverInfo: {
      name: MCP_SERVER_NAME,
      version: MCP_SERVER_VERSION,
      description:
        "Read-only MCP server for The KPI Plus public website. Agents can list pages, fetch Markdown, search published content, and read contact details.",
    },
    name: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
    description:
      "Read-only tools and resources for the public The KPI Plus website.",
    websiteUrl: SITE,
    authentication: {
      required: false,
    },
    transport: {
      type: "streamable-http",
      endpoint: `${SITE}${MCP_ENDPOINT_PATH}`,
    },
    endpoint: `${SITE}${MCP_ENDPOINT_PATH}`,
    capabilities: ["tools", "resources"],
  };
}
