export const AGENT_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id",
} as const;

export const HOMEPAGE_LINK_HEADER = [
  '</llms.txt>; rel="describedby"; type="text/plain"',
  '</.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"',
  '</mcp>; rel="service"; type="application/json"',
  '</>; rel="alternate"; type="text/markdown"',
].join(", ");

export function markdownTokenCount(markdown: string) {
  return Math.max(1, Math.ceil(markdown.length / 4));
}

export function prefersMarkdown(acceptHeader: string | null) {
  if (!acceptHeader) return false;

  const entries = acceptHeader.split(",").map((part) => {
    const [rawType, ...params] = part.trim().split(";");
    const type = (rawType ?? "").trim().toLowerCase();
    let q = 1;
    for (const param of params) {
      const [key, value] = param.trim().split("=");
      if (key === "q") q = Number(value) || 0;
    }
    return { type, q };
  });

  const quality = (types: string[]) =>
    Math.max(0, ...entries.filter((entry) => types.includes(entry.type)).map((entry) => entry.q));

  const markdown = quality(["text/markdown", "text/x-markdown"]);
  if (markdown <= 0) return false;

  const html = quality(["text/html", "application/xhtml+xml"]);
  return markdown >= html;
}

export function isPrivateAgentPath(pathname: string) {
  return (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/partners") ||
    pathname.startsWith("/crm") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname === "/agent-markdown" ||
    pathname.startsWith("/agent-markdown/")
  );
}

export function appendVary(headers: Headers, value: string) {
  const current = headers.get("Vary");
  if (!current) {
    headers.set("Vary", value);
    return;
  }
  const parts = current.split(",").map((part) => part.trim().toLowerCase());
  if (!parts.includes(value.toLowerCase())) {
    headers.set("Vary", `${current}, ${value}`);
  }
}
