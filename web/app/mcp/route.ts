import { AGENT_CORS_HEADERS } from "@/lib/agents/http";
import { handleMcpPayload, MCP_PROTOCOL_VERSION } from "@/lib/agents/mcp";

export const dynamic = "force-dynamic";

function mcpHeaders(sessionId?: string) {
  return {
    ...AGENT_CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "MCP-Protocol-Version": MCP_PROTOCOL_VERSION,
    ...(sessionId ? { "Mcp-Session-Id": sessionId } : {}),
  };
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: AGENT_CORS_HEADERS });
}

export function GET() {
  return new Response("Method Not Allowed", {
    status: 405,
    headers: { ...AGENT_CORS_HEADERS, Allow: "POST, OPTIONS" },
  });
}

export async function POST(request: Request) {
  const sessionId = request.headers.get("mcp-session-id") || crypto.randomUUID();
  const payload = await request.json().catch(() => null);
  if (payload == null) {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400, headers: mcpHeaders(sessionId) },
    );
  }

  const result = handleMcpPayload(payload);
  if (result == null || (Array.isArray(result) && result.length === 0)) {
    return new Response(null, { status: 202, headers: mcpHeaders(sessionId) });
  }

  return Response.json(result, { headers: mcpHeaders(sessionId) });
}
