import { SITE } from "@/lib/seo";

export const dynamic = "force-static";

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

export function GET() {
  const body = [
    "User-Agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    "Allow: /",
    ...DISALLOW.map((path) => `Disallow: ${path}`),
    "",
    `Host: ${SITE.replace("https://", "")}`,
    `Sitemap: ${SITE}/sitemap.xml`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
