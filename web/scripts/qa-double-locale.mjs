const locales = ["", "/en", "/ru", "/zh"];
const paths = [
  "/solutions",
  "/solutions/hotel-ai-automation",
  "/solutions/hotel-training-team-development",
  "/solutions/hotel-systems-implementation",
  "/solutions/hotel-direct-bookings",
  "/solutions/hotel-website-design",
  "/tools",
  "/insights",
  "/about-us",
  "/contact-us",
  "/",
];
const bad = [];
for (const loc of locales) {
  for (const p of paths) {
    const path = p === "/" ? loc || "/" : `${loc}${p}`;
    const url = `https://thekpiplus.com${path === "/" ? "/" : path}`;
    const res = await fetch(url, { headers: { accept: "text/html" } });
    if (!res.ok) {
      bad.push({ url, status: res.status, type: "page" });
      continue;
    }
    const html = await res.text();
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    for (const h of hrefs) {
      if (/\/(en|ru|zh)\/\1(?:\/|#|\?|$)/.test(h) || h.includes("/en/en") || h.includes("/ru/ru") || h.includes("/zh/zh")) {
        bad.push({ url, href: h, type: "double-locale" });
      }
    }
  }
}
console.log(JSON.stringify(bad, null, 2));
console.log("count", bad.length);
