import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { COMPANY } from "@/lib/company";
import { homeCopy } from "@/lib/localized-ui";
import { SITE, brandName, localeFromPath, pageByRoute } from "@/lib/seo";
import { normalizePublicPath } from "./paths";

const ROOT = join(process.cwd(), "content", "pages");

function contentFile(route: string) {
  if (route === "/") return join(ROOT, "index.md");
  return join(ROOT, `${route.replace(/^\//, "")}.md`);
}

function metaValue(raw: string, key: string) {
  const match = raw.match(new RegExp(`^\\*\\*${key}:\\*\\*\\s*(.+)$`, "m"));
  return match?.[1]?.trim() ?? "";
}

function cleanHandoffMarkdown(raw: string) {
  const main = raw.includes("### MAIN") ? (raw.split("### MAIN")[1] ?? raw) : raw;
  const body = main.split("### FOOTER")[0] ?? main;
  return body
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return true;
      if (trimmed.startsWith("**Source:**") || trimmed.startsWith("**Language:**")) return false;
      if (trimmed.startsWith("**Title:**") || trimmed.startsWith("**Description:**")) return false;
      if (trimmed.startsWith("**Canonical:**") || trimmed.startsWith("**SeoTitle:**")) return false;
      if (trimmed === "### HEADER" || trimmed === "### SECTION" || trimmed === "### MAIN") return false;
      return true;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function homeMarkdown(route: string) {
  const locale = localeFromPath(route);
  const copy = homeCopy[locale];
  const page = pageByRoute.get(route);
  const title = page?.title ?? brandName(locale);
  const description = page?.description ?? copy.lead;
  const heading = [copy.h1a, copy.h1b, copy.h1c].filter(Boolean).join(" ");
  const cards = copy.cards.map(([cardTitle, body]) => `- **${cardTitle}:** ${body}`).join("\n");
  const problems = copy.problems.map((item) => `- ${item}`).join("\n");
  const pillars = copy.pillars.map(([num, pillarTitle, body]) => `- ${num} **${pillarTitle}:** ${body}`).join("\n");
  const steps = copy.steps.map(([num, stepTitle, body]) => `${num}. **${stepTitle}:** ${body}`).join("\n");

  return [
    `# ${heading}`,
    "",
    `> ${description}`,
    "",
    copy.lead,
    "",
    `Canonical: ${page?.canonical ?? `${SITE}${route === "/" ? "/" : route}`}`,
    "",
    `## ${copy.kicker}`,
    "",
    cards,
    "",
    `## ${copy.problemTitle}`,
    "",
    copy.problemLead,
    "",
    problems,
    "",
    `## ${copy.pillarTitle}`,
    "",
    pillars,
    "",
    `## ${copy.stepTitle}`,
    "",
    steps,
    "",
    `## ${copy.auditTitle}`,
    "",
    copy.auditBody,
    "",
    `[${copy.audit}](${route === "/" ? "/#audit" : `${route}#audit`})`,
    "",
    contactBlock(locale === "th"),
  ].join("\n");
}

function contactBlock(thai: boolean) {
  return [
    thai ? "## ติดต่อ" : "## Contact",
    "",
    `- ${thai ? COMPANY.companyNameTh : COMPANY.companyNameEn}`,
    `- ${thai ? COMPANY.addressTh : COMPANY.addressEn}`,
    `- Email: ${COMPANY.email}`,
    `- Phone: ${COMPANY.phones.map((item) => item.display).join(", ")}`,
    `- WhatsApp: ${COMPANY.whatsappHref}`,
  ].join("\n");
}

function fallbackMarkdown(route: string) {
  const page = pageByRoute.get(route);
  const locale = localeFromPath(route);
  const title = page?.title ?? brandName(locale);
  const description = page?.description ?? "";
  const canonical = page?.canonical ?? `${SITE}${route === "/" ? "/" : route}`;
  return [`# ${title}`, "", description, "", `Canonical: ${canonical}`, "", contactBlock(locale === "th")].join("\n");
}

export function markdownForPath(pathname: string) {
  const route = normalizePublicPath(pathname);
  if (route === "/" || route === "/en" || route === "/ru" || route === "/zh") {
    if (route === "/") {
      const file = contentFile("/");
      if (existsSync(file)) {
        const raw = readFileSync(file, "utf8");
        const title = metaValue(raw, "Title") || pageByRoute.get("/")?.title || brandName("th");
        const description = metaValue(raw, "Description") || pageByRoute.get("/")?.description || "";
        const canonical = metaValue(raw, "Canonical") || `${SITE}/`;
        return [`# ${title}`, "", `> ${description}`, "", `Canonical: ${canonical}`, "", cleanHandoffMarkdown(raw), "", contactBlock(true)].join(
          "\n",
        );
      }
    }
    return homeMarkdown(route);
  }

  const file = contentFile(route);
  if (existsSync(file)) {
    const raw = readFileSync(file, "utf8");
    const locale = localeFromPath(route);
    const title = metaValue(raw, "Title") || pageByRoute.get(route)?.title || brandName(locale);
    const description = metaValue(raw, "Description") || pageByRoute.get(route)?.description || "";
    const canonical = metaValue(raw, "Canonical") || pageByRoute.get(route)?.canonical || `${SITE}${route}`;
    return [`# ${title}`, "", description ? `> ${description}` : "", "", `Canonical: ${canonical}`, "", cleanHandoffMarkdown(raw)].join("\n");
  }

  if (pageByRoute.has(route)) return fallbackMarkdown(route);
  return null;
}

export function markdownResponse(pathname: string) {
  const markdown = markdownForPath(pathname);
  if (!markdown) {
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(markdown.endsWith("\n") ? markdown : `${markdown}\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      Vary: "Accept",
    },
  });
}
