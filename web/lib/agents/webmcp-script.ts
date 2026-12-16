export const WEBMCP_SCRIPT = `(() => {
  if (typeof window === "undefined") return;
  var path = window.location.pathname || "/";
  if (/^\\/(admin|dashboard|partners|crm)(\\/|$)/.test(path)) return;

  var registered = false;

  function contexts() {
    var list = [];
    try { if (document.modelContext && typeof document.modelContext.registerTool === "function") list.push(document.modelContext); } catch (e) {}
    try {
      if (navigator.modelContext && typeof navigator.modelContext.registerTool === "function" && list.indexOf(navigator.modelContext) === -1) {
        list.push(navigator.modelContext);
      }
    } catch (e) {}
    return list;
  }

  function textResult(value) {
    var text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    return { content: [{ type: "text", text: text }] };
  }

  async function fetchText(url, accept) {
    var response = await fetch(url, { headers: accept ? { Accept: accept } : undefined });
    return await response.text();
  }

  var tools = [
    {
      name: "get_site_overview",
      description: "Return The KPI Plus company summary, languages, and public contact details.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async function () {
        return textResult({
          name: "The KPI Plus",
          url: "https://thekpiplus.com",
          summary: "Hospitality performance and growth partner in Phuket for independent hotels.",
          languages: ["th", "en", "ru", "zh"],
          llmsTxt: await fetchText("/llms.txt")
        });
      }
    },
    {
      name: "get_page_markdown",
      description: "Fetch a public thekpiplus.com page as Markdown. Path must stay on this site.",
      inputSchema: {
        type: "object",
        properties: { path: { type: "string", description: "Public path such as / or /en/about-us" } },
        required: ["path"],
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var nextPath = (input && input.path) || "/";
        if (typeof nextPath !== "string" || nextPath.indexOf("://") !== -1 || nextPath.charAt(0) !== "/") {
          return textResult("Path must be a site-relative URL starting with /.");
        }
        return textResult(await fetchText(nextPath, "text/markdown"));
      }
    },
    {
      name: "get_contact",
      description: "Return public contact details and the hotel performance audit page.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async function () {
        return textResult({
          email: "info@thekpiplus.com",
          phones: ["+66 82 635 6266", "+66 62 635 6646"],
          contactPage: "https://thekpiplus.com/contact-us",
          auditPage: "https://thekpiplus.com/audit"
        });
      }
    },
    {
      name: "list_key_pages",
      description: "List the main public pages for The KPI Plus.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async function () {
        return textResult(await fetchText("/llms.txt"));
      }
    }
  ];

  function registerAll() {
    if (registered) return true;
    var targets = contexts();
    if (!targets.length) return false;
    registered = true;
    targets.forEach(function (ctx) {
      tools.forEach(function (tool) {
        try {
          var result = ctx.registerTool(tool);
          if (result && typeof result.catch === "function") result.catch(function () {});
        } catch (e) {}
      });
    });
    return true;
  }

  registerAll();
  document.addEventListener("DOMContentLoaded", registerAll);
  window.addEventListener("load", registerAll);
  var tries = 0;
  var timer = window.setInterval(function () {
    tries += 1;
    if (registerAll() || tries > 20) window.clearInterval(timer);
  }, 250);
})();`;
