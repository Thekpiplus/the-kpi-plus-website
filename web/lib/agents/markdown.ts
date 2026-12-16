import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { COMPANY } from "@/lib/company";
import { localeFromPath, pageByRoute, pages, SITE, type Locale, type SeoEntry } from "@/lib/seo";

const CONTENT_ROOT = join(process.cwd(), "content", "pages");

const PRIVATE_ROUTE = [/^\/admin/, /^\/dashboard/, /^\/partners/, /^\/login/, /^\/crm/];

export type PageMarkdown = {
  route: string;
  locale: Locale;
  title: string;
  description: string;
  canonical: string;
  markdown: string;
};

function normalizePath(pathname: string) {
  const clean = pathname.split("?")[0]?.split("#")[0] ?? "/";
  if (!clean || clean === "/") return "/";
  return clean.replace(/\/+$/, "") || "/";
}

function contentFileForRoute(route: string) {
  if (route === "/") return join(CONTENT_ROOT, "index.md");
  return join(CONTENT_ROOT, `${route.replace(/^\//, "")}.md`);
}

function seoFor(route: string): SeoEntry | undefined {
  return pageByRoute.get(route);
}

function isPublicRoute(route: string) {
  if (PRIVATE_ROUTE.some((pattern) => pattern.test(route))) return false;
  return pageByRoute.has(route);
}

function rewriteHref(href: string) {
  if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:")) {
    return href;
  }
  return href
    .replace(/^(?:\.\.\/)+/, "/")
    .replace(/\.html($|#)/, "$1")
    .replace(/^([^/#])/, "/$1")
    .replace(/\/index($|#)/, "/$1")
    .replace(/^\/#/, "/#");
}

function extractBody(raw: string) {
  const main = raw.split("### MAIN")[1];
  const source = (main ?? raw).split("### FOOTER")[0] ?? raw;
  return source
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      return trimmed !== "### SECTION" && trimmed !== "### HEADER" && trimmed !== "### MAIN" && trimmed !== "### FOOTER";
    })
    .join("\n")
    .replace(/\]\(([^)]+)\)/g, (_match, href: string) => `](${rewriteHref(href)})`)
    .trim();
}

function fallbackBody(entry: SeoEntry) {
  const locale = localeFromPath(entry.route);
  const related = pages
    .filter((page) => page.language === entry.language && page.route !== entry.route)
    .filter((page) => !page.route.startsWith("/insights/") && !page.route.startsWith("/case-studies/"))
    .slice(0, 12)
    .map((page) => `- [${page.title}](${SITE}${page.route === "/" ? "/" : page.route})`)
    .join("\n");

  const contact =
    locale === "th"
      ? `ติดต่อ ${COMPANY.companyNameTh} ที่ ${COMPANY.email} หรือ ${COMPANY.phones[0]?.display ?? ""}`
      : `Contact ${COMPANY.companyNameEn} at ${COMPANY.email} or ${COMPANY.phones[0]?.display ?? ""}`;

  return [`${entry.description}`, "", contact, "", related].filter(Boolean).join("\n");
}

export function pageMarkdown(pathname: string): PageMarkdown | null {
  const route = normalizePath(pathname);
  if (!isPublicRoute(route)) return null;

  const entry = seoFor(route);
  if (!entry) return null;

  const file = contentFileForRoute(route);
  const body = existsSync(file) ? extractBody(readFileSync(file, "utf8")) : fallbackBody(entry);
  const locale = (entry.language as Locale) || localeFromPath(route);
  const canonical = entry.canonical || `${SITE}${route === "/" ? "/" : route}`;

  const markdown = [
    "---",
    `title: ${JSON.stringify(entry.title)}`,
    `description: ${JSON.stringify(entry.description)}`,
    `canonical: ${canonical}`,
    `language: ${locale}`,
    "agent:",
    "  alternate_markdown: true",
    "---",
    "",
    `# ${entry.title}`,
    "",
    `> ${entry.description}`,
    "",
    `Canonical: ${canonical}`,
    "",
    body,
    "",
    "## Agent resources",
    "",
    `- [llms.txt](${SITE}/llms.txt)`,
    `- [MCP server card](${SITE}/.well-known/mcp/server-card.json)`,
    `- Request this page with \`Accept: text/markdown\` for the Markdown representation.`,
    "",
  ].join("\n");

  return {
    route,
    locale,
    title: entry.title,
    description: entry.description,
    canonical,
    markdown,
  };
}

export function listPublicPages(language?: string) {
  return pages
    .filter((page) => !PRIVATE_ROUTE.some((pattern) => pattern.test(page.route)))
    .filter((page) => (language ? page.language === language : true))
    .map((page) => ({
      route: page.route,
      language: page.language,
      title: page.title,
      description: page.description,
      canonical: page.canonical,
    }));
}

export function searchPublicPages(query: string, language?: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return listPublicPages(language).filter((page) =>
    [page.route, page.title, page.description].some((value) => value.toLowerCase().includes(needle)),
  );
}

export function siteOverview() {
  return {
    name: "The KPI Plus",
    legalName: COMPANY.companyNameEn,
    url: SITE,
    summary:
      "Hospitality performance and growth partner in Phuket. Helps independent hotels improve revenue, demand, direct booking, technology, and team ways of working.",
    languages: ["th", "en", "ru", "zh"],
    defaultLanguage: "th",
    contact: contactDetails(),
  };
}

export function contactDetails() {
  return {
    company: COMPANY.companyNameEn,
    companyTh: COMPANY.companyNameTh,
    email: COMPANY.email,
    phones: COMPANY.phones.map((phone) => phone.display),
    address: COMPANY.addressEn,
    addressTh: COMPANY.addressTh,
    line: COMPANY.lineHref,
    whatsapp: COMPANY.whatsappHref,
    maps: COMPANY.mapsShare,
    contactPage: `${SITE}/contact-us`,
    auditPage: `${SITE}/audit`,
  };
}
