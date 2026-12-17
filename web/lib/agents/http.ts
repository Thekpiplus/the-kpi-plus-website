import { SITE } from "@/lib/seo";

export const AGENT_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
} as const;

export function agentLinkHeader(pathname = "/") {
  const path = pathname === "/" ? "/" : pathname.replace(/\/$/, "") || "/";
  return [
    `</llms.txt>; rel="describedby"; type="text/plain"`,
    `<${path}>; rel="alternate"; type="text/markdown"`,
    `</.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"`,
    `</mcp>; rel="service"; type="application/json"`,
  ].join(", ");
}

export function publicOrigin() {
  return SITE;
}
