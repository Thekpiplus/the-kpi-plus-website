import { handleMcpMessage, parseMcpBody } from "@/lib/agent/mcp";
import { MCP_SERVER_NAME, MCP_SERVER_VERSION, mcpServerCard } from "@/lib/agent/site";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id",
};

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      ...CORS,
      "Cache-Control": "no-store",
    },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export function GET() {
  return json({
    name: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
    transport: "streamable-http",
    serverCard: mcpServerCard(),
  });
}

export async function POST(request: Request) {
  const raw = await request.text();
  const parsed = parseMcpBody(raw);
  if (!parsed) {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }

  if (Array.isArray(parsed)) {
    const replies = parsed.map((message) => handleMcpMessage(message)).filter((item) => item !== null);
    if (!replies.length) return new Response(null, { status: 202, headers: CORS });
    return json(replies);
  }

  const reply = handleMcpMessage(parsed);
  if (!reply) return new Response(null, { status: 202, headers: CORS });
  return json(reply);
}
