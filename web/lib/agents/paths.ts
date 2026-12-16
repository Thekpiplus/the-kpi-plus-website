const PRIVATE_PREFIXES = [
  "/admin",
  "/admin-design",
  "/crm",
  "/dashboard",
  "/partners",
  "/login",
  "/api",
  "/mcp",
  "/agent-markdown",
  "/_next",
];

const STATIC_EXT = /\.(?:webp|svg|png|jpe?g|gif|ico|woff2?|ttf|css|js|map|xml|txt|json|pdf)$/i;

export function normalizePublicPath(pathname: string) {
  const raw = pathname.split("?")[0]?.split("#")[0] ?? "/";
  let path = raw.startsWith("/") ? raw : `/${raw}`;
  if (path === "/index.md") return "/";
  if (path.endsWith(".md")) path = path.slice(0, -3) || "/";
  if (path.length > 1) path = path.replace(/\/$/, "");
  if (path === "/about") return "/about-us";
  if (path === "/contact") return "/contact-us";
  if (/^\/(en|ru|zh)\/about$/.test(path)) return path.replace(/\/about$/, "/about-us");
  if (/^\/(en|ru|zh)\/contact$/.test(path)) return path.replace(/\/contact$/, "/contact-us");
  return path || "/";
}

export function isPrivatePath(pathname: string) {
  const path = pathname.split("?")[0] ?? pathname;
  return PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function isMarkdownDocumentPath(pathname: string) {
  if (!pathname || pathname === "/agent-markdown") return false;
  if (pathname === "/llms.txt" || pathname === "/robots.txt" || pathname === "/sitemap.xml") return false;
  if (pathname.startsWith("/.well-known/")) return false;
  if (STATIC_EXT.test(pathname) && !pathname.endsWith(".md")) return false;
  if (isPrivatePath(pathname)) return false;
  return true;
}

export function wantsMarkdownSuffix(pathname: string) {
  return pathname === "/index.md" || pathname.endsWith(".md");
}
