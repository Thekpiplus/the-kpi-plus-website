/** Inline so scanners and browsers see registerTool during the first page load. */
export const WEBMCP_REGISTER_SCRIPT = `(function(){
  if (window.__kpiWebMcpRegistered) return;
  var path = location.pathname || "/";
  if (/^\\/(admin|dashboard|partners|crm|login)(\\/|$)/.test(path)) return;
  var context = (document.modelContext || navigator.modelContext);
  if (!context || typeof context.registerTool !== "function") return;
  window.__kpiWebMcpRegistered = true;
  function readMarkdown(pagePath) {
    return fetch(pagePath, { headers: { Accept: "text/markdown" } }).then(function(response) {
      return response.text().then(function(text) {
        if (!response.ok) throw new Error("Unable to read " + pagePath);
        return text;
      });
    });
  }
  var tools = [
    {
      name: "get_site_overview",
      description: "Summarise The KPI Plus, its languages, and how to contact the Phuket team.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: function() {
        return Promise.resolve(JSON.stringify({
          name: "The KPI Plus",
          description: "Hospitality performance and growth partner based in Phuket for independent hotels.",
          languages: ["th", "en", "ru", "zh"],
          contact: "/contact-us",
          audit: "/#audit",
          llms: "/llms.txt"
        }));
      }
    },
    {
      name: "list_key_pages",
      description: "List the main public pages on thekpiplus.com.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: function() {
        return Promise.resolve(["/","/en","/solutions","/approach","/insights","/case-studies","/about-us","/contact-us","/tools","/llms.txt"].join("\\n"));
      }
    },
    {
      name: "get_page_markdown",
      description: "Fetch the Markdown representation of a public page path.",
      inputSchema: {
        type: "object",
        properties: { path: { type: "string", description: "Public path such as / or /en/about-us" } },
        required: ["path"],
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: function(input) {
        var next = input && typeof input.path === "string" && input.path ? input.path : "/";
        return readMarkdown(next);
      }
    },
    {
      name: "get_contact_details",
      description: "Return public contact details for The KPI Plus in Phuket.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: function() { return readMarkdown("/contact-us"); }
    },
    {
      name: "open_page",
      description: "Open a public page on this site in the current tab.",
      inputSchema: {
        type: "object",
        properties: { path: { type: "string", description: "Public path to open" } },
        required: ["path"],
        additionalProperties: false
      },
      execute: function(input) {
        var next = input && typeof input.path === "string" && input.path.charAt(0) === "/" ? input.path : "/";
        location.assign(next);
        return Promise.resolve("Opening " + next);
      }
    }
  ];
  tools.forEach(function(tool) {
    try { context.registerTool(tool); } catch (error) {}
  });
})();`;
