import { SITE } from "@/lib/seo";

const DISALLOW = [
  "/admin",
  "/admin/",
  "/admin-design",
  "/admin-design/",
  "/login",
  "/crm",
  "/crm/",
  "/dashboard",
  "/dashboard/",
  "/partners",
  "/partners/",
  "/api/crm",
  "/api/partners",
];

export function robotsTxt() {
  return [
    "User-Agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    "Allow: /",
    ...DISALLOW.map((path) => `Disallow: ${path}`),
    "",
    `Host: ${SITE.replace("https://", "")}`,
    `Sitemap: ${SITE}/sitemap.xml`,
    "",
  ].join("\n");
}
