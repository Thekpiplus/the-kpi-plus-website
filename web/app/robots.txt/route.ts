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

export function GET() {
  const body = [
    "# Content usage preferences for automated clients.",
    "# search: search indexing and short excerpts.",
    "# ai-input: using this content as input for AI answers.",
    "# ai-train: training or fine-tuning models.",
    "",
    "User-agent: *",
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
      "Cache-Control": "public, max-age=3600",
    },
  });
}
