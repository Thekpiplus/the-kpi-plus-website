import { AGENT_CORS_HEADERS } from "@/lib/agents/http";
import { mcpServerCard } from "@/lib/agents/mcp";

export const dynamic = "force-static";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: AGENT_CORS_HEADERS });
}

export function GET() {
  return Response.json(mcpServerCard(), {
    headers: {
      ...AGENT_CORS_HEADERS,
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}
