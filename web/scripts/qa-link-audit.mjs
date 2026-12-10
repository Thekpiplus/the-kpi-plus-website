/**
 * Crawl public site: status of seo-manifest routes + extract/check internal links & anchors.
 * Usage: node scripts/qa-link-audit.mjs [baseUrl]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const base = (process.argv[2] || "https://thekpiplus.com").replace(/\/$/, "");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "content/seo-manifest.json"), "utf8"));
const routes = [...new Set(manifest.map((r) => r.route))].sort();

const SKIP_PREFIXES = ["/dashboard", "/admin", "/api", "/login", "/ops", "/_next"];
const EXTERNAL_OK_HOSTS = new Set(["thekpiplus.com", "www.thekpiplus.com"]);

const concurrency = 8;
const statusCache = new Map();
const htmlCache = new Map();
const broken = [];
const soft = [];
const missingAnchors = [];
const redirectChains = [];

function absUrl(href, fromPath) {
  if (!href || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) return null;
  if (href.startsWith("#")) return `${base}${fromPath}${href}`;
  try {
    const u = new URL(href, `${base}${fromPath}`);
    return u.href;
  } catch {
    return null;
  }
}

function isInternal(url) {
  try {
    const u = new URL(url);
    return EXTERNAL_OK_HOSTS.has(u.hostname) || u.origin === new URL(base).origin;
  } catch {
    return false;
  }
}

function pathOnly(url) {
  const u = new URL(url);
  return u.pathname.replace(/\/$/, "") || "/";
}

async function fetchStatus(url, { method = "GET", follow = true } = {}) {
  const key = `${method}:${url}`;
  if (statusCache.has(key)) return statusCache.get(key);
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(url, {
      method,
      redirect: follow ? "follow" : "manual",
      signal: controller.signal,
      headers: { "user-agent": "KPI-Plus-QA-LinkAudit/1.0", accept: "text/html,*/*" },
    });
    const out = {
      ok: res.ok,
      status: res.status,
      finalUrl: res.url,
      redirected: res.redirected,
      contentType: res.headers.get("content-type") || "",
      body: method === "GET" && (res.headers.get("content-type") || "").includes("text/html") ? await res.text() : null,
    };
    statusCache.set(key, out);
    return out;
  } catch (err) {
    const out = { ok: false, status: 0, error: String(err.message || err), finalUrl: url, body: null };
    statusCache.set(key, out);
    return out;
  } finally {
    clearTimeout(t);
  }
}

async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

function extractLinks(html) {
  const hrefs = [];
  const re = /<a\b[^>]*\bhref\s*=\s*(["'])(.*?)\1/gi;
  let m;
  while ((m = re.exec(html))) hrefs.push(m[2].trim());
  return hrefs;
}

function extractIds(html) {
  const ids = new Set();
  const re = /\bid\s*=\s*(["'])(.*?)\1/gi;
  let m;
  while ((m = re.exec(html))) ids.add(m[2]);
  // Next.js / React often use name for anchors too
  const nameRe = /<(?:a|h[1-6])\b[^>]*\bname\s*=\s*(["'])(.*?)\1/gi;
  while ((m = nameRe.exec(html))) ids.add(m[2]);
  return ids;
}

console.log(`Base: ${base}`);
console.log(`Manifest routes: ${routes.length}`);

// 1) Check every manifest route
const routeResults = await mapPool(routes, concurrency, async (route) => {
  const url = `${base}${route === "/" ? "/" : route}`;
  const res = await fetchStatus(url);
  if (res.body) htmlCache.set(pathOnly(url), res.body);
  return { route, ...res };
});

const badRoutes = routeResults.filter((r) => !r.ok || r.status >= 400);
console.log(`Manifest OK: ${routeResults.length - badRoutes.length}/${routeResults.length}`);
if (badRoutes.length) {
  for (const r of badRoutes) broken.push({ type: "manifest-route", from: "seo-manifest", href: r.route, status: r.status, error: r.error });
}

// 2) Crawl links from Thai + EN hubs + tools + a few articles
const seedPaths = [
  "/",
  "/en",
  "/ru",
  "/zh",
  "/solutions",
  "/en/solutions",
  "/insights",
  "/en/insights",
  "/tools",
  "/contact-us",
  "/about-us",
  "/case-studies",
  "/partner",
  "/privacy",
  "/cookies",
  "/en/contact-us",
];

const linkMap = new Map(); // target -> [{from, raw}]
for (const seed of seedPaths) {
  let html = htmlCache.get(pathOnly(`${base}${seed}`));
  if (!html) {
    const res = await fetchStatus(`${base}${seed === "/" ? "/" : seed}`);
    html = res.body;
    if (html) htmlCache.set(pathOnly(`${base}${seed}`), html);
  }
  if (!html) continue;
  for (const raw of extractLinks(html)) {
    const full = absUrl(raw, seed === "/" ? "/" : seed);
    if (!full || !isInternal(full)) continue;
    const u = new URL(full);
    if (SKIP_PREFIXES.some((p) => u.pathname === p || u.pathname.startsWith(p + "/"))) continue;
    const key = u.origin + u.pathname + u.search + u.hash;
    if (!linkMap.has(key)) linkMap.set(key, []);
    linkMap.get(key).push({ from: seed, raw });
  }
}

console.log(`Unique internal links from seeds: ${linkMap.size}`);

const linkTargets = [...linkMap.keys()];
await mapPool(linkTargets, concurrency, async (target) => {
  const u = new URL(target);
  const pageUrl = `${u.origin}${u.pathname}${u.search}`;
  const hash = u.hash ? u.hash.slice(1) : "";
  const res = await fetchStatus(pageUrl);
  const refs = linkMap.get(target);
  if (!res.ok) {
    broken.push({ type: "internal-link", from: refs[0].from, href: target, status: res.status, error: res.error });
    return;
  }
  if (res.redirected && pathOnly(res.finalUrl) !== pathOnly(pageUrl)) {
    redirectChains.push({ from: refs[0].from, href: target, final: res.finalUrl });
  }
  if (hash) {
    let html = res.body;
    if (!html) {
      const again = await fetchStatus(pageUrl);
      html = again.body;
    }
    if (html) {
      const ids = extractIds(html);
      // decodeURIComponent for encoded hashes
      let decoded = hash;
      try {
        decoded = decodeURIComponent(hash);
      } catch {}
      if (!ids.has(hash) && !ids.has(decoded)) {
        missingAnchors.push({ from: refs[0].from, href: target, hash: decoded, sampleIds: [...ids].slice(0, 8) });
      }
    }
  }
});

// 3) Also spot-check sitemap.xml urls if present
try {
  const sm = await fetchStatus(`${base}/sitemap.xml`);
  if (sm.ok && sm.body) {
    const locs = [...sm.body.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    console.log(`Sitemap URLs: ${locs.length}`);
    const missingFromManifest = locs
      .map((l) => {
        try {
          return new URL(l).pathname.replace(/\/$/, "") || "/";
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .filter((p) => !routes.includes(p) && !routes.includes(p === "/" ? "/" : p));
    // normalize: routes already have leading /
    const routeSet = new Set(routes.map((r) => (r.replace(/\/$/, "") || "/")));
    const notInManifest = [];
    for (const loc of locs) {
      const p = new URL(loc).pathname.replace(/\/$/, "") || "/";
      if (!routeSet.has(p)) notInManifest.push(p);
    }
    if (notInManifest.length) soft.push({ type: "sitemap-not-in-manifest", paths: notInManifest.slice(0, 40), count: notInManifest.length });
  }
} catch {}

const report = {
  base,
  checkedAt: new Date().toISOString(),
  manifestRoutes: routes.length,
  manifestFailures: badRoutes.map((r) => ({ route: r.route, status: r.status, error: r.error })),
  brokenLinks: broken,
  missingAnchors,
  redirects: redirectChains.slice(0, 50),
  soft,
  summary: {
    manifestFail: badRoutes.length,
    broken: broken.length,
    missingAnchors: missingAnchors.length,
    redirectsNoted: redirectChains.length,
  },
};

const outPath = path.join(root, "scripts", "qa-link-audit-report.json");
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log("\n=== SUMMARY ===");
console.log(JSON.stringify(report.summary, null, 2));
if (badRoutes.length) {
  console.log("\nManifest failures:");
  for (const r of badRoutes) console.log(`  ${r.status} ${r.route} ${r.error || ""}`);
}
if (broken.length) {
  console.log("\nBroken links:");
  for (const b of broken) console.log(`  [${b.type}] ${b.status} ${b.href} (from ${b.from})`);
}
if (missingAnchors.length) {
  console.log("\nMissing anchors:");
  for (const a of missingAnchors) console.log(`  ${a.href} (from ${a.from})`);
}
console.log(`\nWrote ${outPath}`);
process.exit(badRoutes.length || broken.length ? 1 : 0);
