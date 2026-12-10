const manifest = JSON.parse(await import("node:fs").then((fs) => fs.readFileSync(new URL("../content/seo-manifest.json", import.meta.url), "utf8")));
const routes = manifest.filter((r) => r.language === "th" && r.route.startsWith("/insights/") && r.route !== "/insights").map((r) => r.route);
const bad = [];
for (const route of routes) {
  const res = await fetch(`https://thekpiplus.com${route}`);
  const html = await res.text();
  const art = html.match(/<article[\s\S]*?<\/article>/)?.[0] || "";
  const h2 = [...art.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  const contentH2 = h2.filter((t) => !/บริการที่เกี่ยวข้อง|ต้องการดูว่าโรงแรม/.test(t));
  const takeJson = /kpi-article-takeaway[\s\S]{0,200}\[&amp;quot;type&amp;quot;|kpi-article-takeaway[\s\S]{0,200}\[\{&quot;type&quot;|kpi-article-takeaway[\s\S]{0,400}\[\{/.test(art);
  if (!contentH2.length || takeJson) bad.push({ route, contentH2: contentH2.length, takeJson, h2 });
}
console.log(JSON.stringify({ total: routes.length, bad: bad.length, items: bad }, null, 2));
