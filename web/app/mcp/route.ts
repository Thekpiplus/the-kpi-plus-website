import { AGENT_CORS_HEADERS } from "@/lib/agents/http";
import { handleMcpPayload } from "@/lib/agents/mcp";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      ...AGENT_CORS_HEADERS,
      "Cache-Control": "no-store",
    },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: AGENT_CORS_HEADERS });
}

export function GET() {
  return json({ error: "Use POST with a JSON-RPC MCP message." }, 405);
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }

  const result = handleMcpPayload(payload);
  if (result === null || (Array.isArray(result) && result.length === 0)) {
    return new Response(null, { status: 202, headers: AGENT_CORS_HEADERS });
  }

  const accept = request.headers.get("accept") ?? "";
  if (accept.includes("text/event-stream") && !accept.includes("application/json")) {
    const messages = Array.isArray(result) ? result : [result];
    const body = messages.map((message) => `event: message\ndata: ${JSON.stringify(message)}\n\n`).join("");
    return new Response(body, {
      headers: {
        ...AGENT_CORS_HEADERS,
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  return json(result);
}
