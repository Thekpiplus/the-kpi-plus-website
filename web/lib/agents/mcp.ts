import { SITE } from "@/lib/seo";
import { llmsTxt } from "./llms";
import { contactDetails, listPublicPages, pageMarkdown, searchPublicPages, siteOverview } from "./markdown";

export const MCP_PROTOCOL_VERSION = "2025-06-18";
export const MCP_SERVER_NAME = "the-kpi-plus";
export const MCP_SERVER_VERSION = "1.0.0";

type JsonRpcId = string | number | null;

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: Record<string, unknown>;
};

const TOOLS = [
  {
    name: "get_site_overview",
    description: "Return The KPI Plus company summary, languages, and public contact details.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_pages",
    description: "List public website pages with titles, languages, and canonical URLs.",
    inputSchema: {
      type: "object",
      properties: {
        language: { type: "string", enum: ["th", "en", "ru", "zh"], description: "Optional language filter" },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "search_pages",
    description: "Search public pages by title, description, or path.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search text" },
        language: { type: "string", enum: ["th", "en", "ru", "zh"], description: "Optional language filter" },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_page",
    description: "Return the Markdown representation of a public page path such as / or /en/about-us.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Public path on thekpiplus.com" },
      },
      required: ["path"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_contact",
    description: "Return public contact details and the hotel performance audit page.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
] as const;

const RESOURCES = [
  {
    uri: `${SITE}/llms.txt`,
    name: "llms.txt",
    title: "The KPI Plus llms.txt",
    description: "Agent summary and key page index",
    mimeType: "text/plain",
  },
  {
    uri: `${SITE}/`,
    name: "homepage",
    title: "Homepage Markdown",
    description: "Markdown representation of the Thai homepage",
    mimeType: "text/markdown",
  },
];

function textResult(value: unknown) {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return { content: [{ type: "text", text }] };
}

function callTool(name: string, args: Record<string, unknown>) {
  if (name === "get_site_overview") return textResult(siteOverview());
  if (name === "list_pages") {
    const language = typeof args.language === "string" ? args.language : undefined;
    return textResult(listPublicPages(language));
  }
  if (name === "search_pages") {
    const query = typeof args.query === "string" ? args.query : "";
    const language = typeof args.language === "string" ? args.language : undefined;
    return textResult(searchPublicPages(query, language));
  }
  if (name === "get_page") {
    const path = typeof args.path === "string" ? args.path : "/";
    const page = pageMarkdown(path);
    if (!page) return { content: [{ type: "text", text: `No public page found for ${path}` }], isError: true };
    return textResult(page.markdown);
  }
  if (name === "get_contact") return textResult(contactDetails());
  return null;
}

function readResource(uri: string) {
  if (uri === `${SITE}/llms.txt` || uri === "/llms.txt") {
    return { contents: [{ uri: `${SITE}/llms.txt`, mimeType: "text/plain", text: llmsTxt() }] };
  }
  if (uri === `${SITE}/` || uri === "/") {
    const page = pageMarkdown("/");
    return { contents: [{ uri: `${SITE}/`, mimeType: "text/markdown", text: page?.markdown ?? "" }] };
  }
  return null;
}

export function mcpServerCard() {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    version: "1.0",
    protocolVersion: MCP_PROTOCOL_VERSION,
    name: MCP_SERVER_NAME,
    serverInfo: {
      name: MCP_SERVER_NAME,
      title: "The KPI Plus",
      version: MCP_SERVER_VERSION,
    },
    description: "Public MCP server for The KPI Plus website content, page Markdown, and contact details.",
    documentationUrl: `${SITE}/llms.txt`,
    transport: {
      type: "streamable-http",
      endpoint: `${SITE}/mcp`,
    },
    capabilities: {
      tools: { listChanged: false },
      resources: { subscribe: false, listChanged: false },
    },
    authentication: { required: false },
    instructions:
      "Use the tools to read public The KPI Plus pages and contact details. This server does not expose CRM or partner data.",
    tools: TOOLS,
    resources: RESOURCES,
  };
}

function result(id: JsonRpcId, value: unknown) {
  return { jsonrpc: "2.0", id, result: value };
}

function error(id: JsonRpcId, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

export function handleMcpMessage(message: JsonRpcRequest) {
  const id = message.id ?? null;
  const method = message.method ?? "";
  const params = message.params ?? {};

  if (method === "initialize") {
    return result(id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
      serverInfo: { name: MCP_SERVER_NAME, title: "The KPI Plus", version: MCP_SERVER_VERSION },
      instructions: "Public read-only tools for The KPI Plus website content.",
    });
  }

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "ping") return result(id, {});
  if (method === "tools/list") return result(id, { tools: TOOLS });
  if (method === "resources/list") return result(id, { resources: RESOURCES });
  if (method === "prompts/list") return result(id, { prompts: [] });

  if (method === "tools/call") {
    const name = typeof params.name === "string" ? params.name : "";
    const args =
      params.arguments && typeof params.arguments === "object" ? (params.arguments as Record<string, unknown>) : {};
    const output = callTool(name, args);
    if (!output) return error(id, -32601, `Unknown tool: ${name}`);
    return result(id, output);
  }

  if (method === "resources/read") {
    const uri = typeof params.uri === "string" ? params.uri : "";
    const output = readResource(uri);
    if (!output) return error(id, -32602, `Unknown resource: ${uri}`);
    return result(id, output);
  }

  if (message.id === undefined) return null;
  return error(id, -32601, `Method not found: ${method}`);
}

export function handleMcpPayload(payload: unknown) {
  if (Array.isArray(payload)) {
    return payload.map((item) => handleMcpMessage((item ?? {}) as JsonRpcRequest)).filter((item) => item !== null);
  }
  return handleMcpMessage((payload ?? {}) as JsonRpcRequest);
}
