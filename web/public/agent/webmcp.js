(function () {
  var registered = false;

  function contexts() {
    var list = [];
    if (typeof document !== "undefined" && document.modelContext) list.push(document.modelContext);
    if (typeof navigator !== "undefined" && navigator.modelContext && list.indexOf(navigator.modelContext) === -1) {
      list.push(navigator.modelContext);
    }
    return list;
  }

  function asText(value) {
    return typeof value === "string" ? value : "";
  }

  async function fetchMarkdown(path) {
    var response = await fetch(path, { headers: { Accept: "text/markdown" } });
    var text = await response.text();
    if (!response.ok) return { error: "The page could not be loaded.", status: response.status, path: path };
    return { path: path, markdown: text };
  }

  var tools = [
    {
      name: "list_site_pages",
      description: "Lists public The KPI Plus pages with titles and URLs. Use when you need the site map.",
      inputSchema: {
        type: "object",
        properties: {
          locale: {
            type: "string",
            enum: ["th", "en", "ru", "zh"],
            description: "Limit the list to one language.",
          },
        },
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var locale = asText(input && input.locale);
        var response = await fetch("/llms.txt");
        var text = await response.text();
        if (!response.ok) return { error: "The site overview could not be loaded." };
        if (!locale) return { overview: text };
        var prefix = locale === "th" ? "https://thekpiplus.com/" : "https://thekpiplus.com/" + locale;
        var lines = text.split("\n").filter(function (line) {
          return line.indexOf(prefix) !== -1 || (locale === "th" && line.indexOf("https://thekpiplus.com/") !== -1 && line.indexOf("/en") === -1 && line.indexOf("/ru") === -1 && line.indexOf("/zh") === -1);
        });
        return { locale: locale, links: lines };
      },
    },
    {
      name: "get_page_markdown",
      description: "Returns the Markdown version of a public page. Use when you need the content of a specific path.",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", description: "Public path beginning with /." },
        },
        required: ["path"],
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var path = asText(input && input.path);
        if (!path || path.charAt(0) !== "/") return { error: "Pass a public path that begins with /." };
        return fetchMarkdown(path);
      },
    },
    {
      name: "list_solutions",
      description: "Lists hotel solution pages. Use when the visitor asks what The KPI Plus offers.",
      inputSchema: {
        type: "object",
        properties: {
          locale: {
            type: "string",
            enum: ["th", "en", "ru", "zh"],
            description: "Language of the solutions index.",
          },
        },
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var locale = asText(input && input.locale) || "th";
        var path = locale === "th" ? "/solutions" : "/" + locale + "/solutions";
        return fetchMarkdown(path);
      },
    },
    {
      name: "get_contact_details",
      description: "Returns the published Phuket office address, phone number, and email.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
      execute: async function () {
        return {
          name: "The KPI Plus Co., Ltd.",
          address: "58/15 E Chaofah Rd, Talat Nuea, Mueang Phuket, Phuket 83000, Thailand",
          phone: "+66 82 635 6266",
          email: "info@thekpiplus.com",
          contactPage: "/contact-us",
        };
      },
    },
    {
      name: "search_insights",
      description: "Searches published insight titles and summaries. Use when the visitor asks about an article topic.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Words to match against insight titles and summaries." },
        },
        required: ["query"],
      },
      annotations: { readOnlyHint: true },
      execute: async function (input) {
        var query = asText(input && input.query).trim().toLowerCase();
        if (!query) return { error: "Pass a search query." };
        var page = await fetchMarkdown("/insights");
        if (page.error) return page;
        var matches = page.markdown
          .split("\n")
          .map(function (line) {
            return line.trim();
          })
          .filter(function (line) {
            return line && line.toLowerCase().indexOf(query) !== -1;
          })
          .slice(0, 20);
        return { query: query, matches: matches };
      },
    },
  ];

  function registerOn(mc) {
    if (!mc) return false;
    var controller = new AbortController();
    if (typeof mc.registerTool === "function") {
      tools.forEach(function (tool) {
        try {
          var result = mc.registerTool(tool, { signal: controller.signal });
          if (result && typeof result.catch === "function") result.catch(function () {});
        } catch (error) {}
      });
      return true;
    }
    if (typeof mc.provideContext === "function") {
      try {
        mc.provideContext({ tools: tools });
        return true;
      } catch (error) {
        return false;
      }
    }
    return false;
  }

  function registerAll() {
    if (registered) return true;
    var list = contexts();
    if (!list.length) return false;
    var ok = false;
    list.forEach(function (mc) {
      if (registerOn(mc)) ok = true;
    });
    if (ok) registered = true;
    return ok;
  }

  if (!registerAll()) {
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      if (registerAll() || tries > 50) clearInterval(timer);
    }, 100);
  }
})();
