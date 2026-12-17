import { COMPANY } from "@/lib/company";
import { SITE, pages } from "@/lib/seo";
import { isPrivatePath, normalizePublicPath } from "./paths";
import { markdownForPath } from "./markdown";

const PUBLIC_PAGES = pages.filter((page) => !isPrivatePath(page.route));

export function siteOverview() {
  return {
    name: "The KPI Plus",
    legalName: COMPANY.companyNameEn,
    description:
      "Hospitality performance and growth partner based in Phuket. The KPI Plus helps independent hotels improve revenue, demand, direct booking, technology, and commercial execution.",
    url: SITE,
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
    phones: COMPANY.phones.map((item) => item.display),
    whatsapp: COMPANY.whatsappHref,
    address: COMPANY.addressEn,
    addressTh: COMPANY.addressTh,
    maps: COMPANY.mapsShare,
    contactPage: `${SITE}/contact-us`,
    auditPage: `${SITE}/#audit`,
  };
}

export function listPublicPages(locale?: string) {
  return PUBLIC_PAGES.filter((page) => !locale || page.language === locale).map((page) => ({
    route: page.route,
    language: page.language,
    title: page.title,
    description: page.description,
    url: page.canonical,
  }));
}

export function searchPublicPages(query: string, locale?: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return listPublicPages(locale).filter((page) => {
    const haystack = `${page.route} ${page.title} ${page.description}`.toLowerCase();
    return haystack.includes(needle);
  });
}

export function pageMarkdown(path: string) {
  const route = normalizePublicPath(path);
  const markdown = markdownForPath(route);
  if (!markdown) return null;
  return { route, markdown };
}
