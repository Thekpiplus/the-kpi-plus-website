import {
  AGENT_CONTACT,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
  buildLlmsTxt,
  markdownForPath,
  publicPages,
  searchPublicPages,
  solutionPages,
} from "@/lib/agent/site";
import { SITE, type Locale } from "@/lib/seo";

type JsonRpcId = string | number | null;

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: Record<string, unknown>;
};

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const TOOLS = [
  {
    name: "list_pages",
    description: "List public pages on the The KPI Plus website, with titles and URLs.",
    inputSchema: {
      type: "object",
      properties: {
        locale: {
          type: "string",
          enum: ["th", "en", "ru", "zh"],
          description: "Limit the list to one language. Omit to return every public page.",
        },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_page",
    description: "Return the Markdown representation of a public page path such as / or /en/about-us.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Public site path, beginning with /.",
        },
      },
      required: ["path"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_solutions",
    description: "List hotel solution pages for a language.",
    inputSchema: {
      type: "object",
      properties: {
        locale: {
          type: "string",
          enum: ["th", "en", "ru", "zh"],
          description: "Language of the solution pages.",
        },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "search_pages",
    description: "Search public page titles, descriptions, and paths.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Words to match against public pages.",
        },
        locale: {
          type: "string",
          enum: ["th", "en", "ru", "zh"],
          description: "Limit matches to one language.",
        },
      },
      required: ["query"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_contact",
    description: "Return the published Phuket office address, phone number, and email for The KPI Plus.",
    inputSchema: {
      type: "object",
      properties: {},
    },
    annotations: { readOnlyHint: true },
  },
] as const;

const RESOURCES = [
  {
    uri: `${SITE}/llms.txt`,
    name: "llms.txt",
    description: "Site overview and key page links for agents.",
    mimeType: "text/plain",
  },
  {
    uri: `${SITE}/`,
    name: "Homepage",
    description: "Thai homepage as Markdown.",
    mimeType: "text/markdown",
  },
  {
    uri: `${SITE}/en`,
    name: "English homepage",
    description: "English homepage as Markdown.",
    mimeType: "text/markdown",
  },
];

function asLocale(value: unknown): Locale | undefined {
  return value === "th" || value === "en" || value === "ru" || value === "zh" ? value : undefined;
}

function textResult(text: string) {
  return { content: [{ type: "text", text }] };
}

function jsonResult(value: unknown) {
  return textResult(JSON.stringify(value, null, 2));
}

function callTool(name: string, args: Record<string, unknown>) {
  if (name === "list_pages") {
    return jsonResult(publicPages(asLocale(args.locale)));
  }
  if (name === "get_page") {
    const path = typeof args.path === "string" ? args.path : "";
    if (!path.startsWith("/")) {
      return textResult("Pass a public path that begins with /.");
    }
    const page = markdownForPath(path);
    return textResult(page.body);
  }
  if (name === "list_solutions") {
    return jsonResult(solutionPages(asLocale(args.locale) ?? "th"));
  }
  if (name === "search_pages") {
    const query = typeof args.query === "string" ? args.query : "";
    if (!query.trim()) return textResult("Pass a search query.");
    return jsonResult(searchPublicPages(query, asLocale(args.locale)));
  }
  if (name === "get_contact") {
    return jsonResult(AGENT_CONTACT);
  }
  return null;
}

function readResource(uri: string) {
  if (uri === `${SITE}/llms.txt` || uri === "/llms.txt") {
    return {
      contents: [
        {
          uri: `${SITE}/llms.txt`,
          mimeType: "text/plain",
          text: buildLlmsTxt(),
        },
      ],
    };
  }
  try {
    const url = new URL(uri, SITE);
    if (url.origin !== SITE) return null;
    const page = markdownForPath(url.pathname);
    if (page.status !== 200) return null;
    return {
      contents: [
        {
          uri,
          mimeType: "text/markdown",
          text: page.body,
        },
      ],
    };
  } catch {
    return null;
  }
}

function rpcResult(id: JsonRpcId, result: unknown) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id: JsonRpcId, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

export function handleMcpMessage(message: JsonRpcRequest) {
  const id = message.id ?? null;
  const method = message.method ?? "";
  const params = message.params ?? {};

  if (message.jsonrpc && message.jsonrpc !== "2.0") {
    return rpcError(id, -32600, "Expected JSON-RPC 2.0.");
  }

  if (method === "initialize") {
    const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
    const protocolVersion = PROTOCOL_VERSIONS.includes(requested) ? requested : "2025-03-26";
    return rpcResult(id, {
      protocolVersion,
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false },
      },
      serverInfo: {
        name: MCP_SERVER_NAME,
        version: MCP_SERVER_VERSION,
      },
      instructions:
        "Read-only server for the public The KPI Plus website. Use tools to list pages, fetch Markdown, search content, and read contact details.",
    });
  }

  if (method === "notifications/initialized" || method.startsWith("notifications/")) {
    return null;
  }

  if (method === "ping") {
    return rpcResult(id, {});
  }

  if (method === "tools/list") {
    return rpcResult(id, { tools: TOOLS });
  }

  if (method === "tools/call") {
    const name = typeof params.name === "string" ? params.name : "";
    const args =
      params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
        ? (params.arguments as Record<string, unknown>)
        : {};
    const result = callTool(name, args);
    if (!result) return rpcError(id, -32602, `Unknown tool: ${name || "(missing)"}`);
    return rpcResult(id, result);
  }

  if (method === "resources/list") {
    return rpcResult(id, { resources: RESOURCES });
  }

  if (method === "resources/read") {
    const uri = typeof params.uri === "string" ? params.uri : "";
    const resource = readResource(uri);
    if (!resource) return rpcError(id, -32602, `Unknown resource: ${uri || "(missing)"}`);
    return rpcResult(id, resource);
  }

  if (id === null) return null;
  return rpcError(id, -32601, `Method not found: ${method || "(missing)"}`);
}

export function parseMcpBody(raw: string): JsonRpcRequest | JsonRpcRequest[] | null {
  try {
    const parsed = JSON.parse(raw) as JsonRpcRequest | JsonRpcRequest[];
    return parsed;
  } catch {
    return null;
  }
}
