/**
 * Fetch every seo-manifest route, extract all internal hrefs, check status + anchors + double-locale.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const base = (process.argv[2] || "https://thekpiplus.com").replace(/\/$/, "");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "content/seo-manifest.json"), "utf8"));
const routes = [...new Set(manifest.map((r) => r.route))].sort();
const concurrency = 6;
const statusCache = new Map();
const SKIP = ["/dashboard", "/admin", "/api", "/login", "/ops", "/_next"];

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

async function get(url) {
  if (statusCache.has(url)) return statusCache.get(url);
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "KPI-Plus-QA-Deep/1.0", accept: "text/html,*/*" },
      signal: controller.signal,
      redirect: "follow",
    });
    const ct = res.headers.get("content-type") || "";
    const body = ct.includes("text/html") ? await res.text() : null;
    const out = { ok: res.ok, status: res.status, finalUrl: res.url, body };
    statusCache.set(url, out);
    return out;
  } catch (err) {
    const out = { ok: false, status: 0, error: String(err.message || err), body: null };
    statusCache.set(url, out);
    return out;
  } finally {
    clearTimeout(t);
  }
}

function abs(href, from) {
  if (!href || /^(mailto:|tel:|javascript:)/i.test(href)) return null;
  try {
    return new URL(href, `${base}${from}`).href;
  } catch {
    return null;
  }
}

function isInternal(url) {
  try {
    const u = new URL(url);
    return u.hostname === "thekpiplus.com" || u.hostname === "www.thekpiplus.com" || u.origin === new URL(base).origin;
  } catch {
    return false;
  }
}

const pageFails = [];
const linkFails = [];
const doubleLocale = [];
const missingAnchors = [];
const externalFails = [];
const seenTargets = new Map(); // urlWithoutHash -> {from, hashes:Set, raws}

console.log(`Deep audit ${routes.length} routes @ ${base}`);

await mapPool(routes, concurrency, async (route) => {
  const url = `${base}${route === "/" ? "/" : route}`;
  const res = await get(url);
  if (!res.ok) {
    pageFails.push({ route, status: res.status, error: res.error });
    return;
  }
  if (!res.body) return;
  for (const raw of [...res.body.matchAll(/href="([^"]+)"/gi)].map((m) => m[1].trim())) {
    if (/\/(en|ru|zh)\/\1(?:\/|#|\?|$)/.test(raw) || /\/(en|ru|zh)\/\1$/.test(raw)) {
      doubleLocale.push({ from: route, href: raw });
    }
    const full = abs(raw, route === "/" ? "/" : route);
    if (!full) continue;
    if (!isInternal(full)) {
      // spot-check a few external later if needed
      continue;
    }
    const u = new URL(full);
    if (SKIP.some((p) => u.pathname === p || u.pathname.startsWith(p + "/"))) continue;
    const pageKey = `${u.origin}${u.pathname}${u.search}`;
    if (!seenTargets.has(pageKey)) seenTargets.set(pageKey, { from: route, hashes: new Set(), raws: [] });
    const entry = seenTargets.get(pageKey);
    entry.raws.push(raw);
    if (u.hash) entry.hashes.add(u.hash.slice(1));
  }
});

console.log(`Unique internal link targets: ${seenTargets.size}`);

await mapPool([...seenTargets.keys()], concurrency, async (pageKey) => {
  const meta = seenTargets.get(pageKey);
  const res = await get(pageKey);
  if (!res.ok) {
    linkFails.push({ from: meta.from, href: pageKey, status: res.status, error: res.error, sample: meta.raws[0] });
    return;
  }
  if (!meta.hashes.size || !res.body) return;
  const ids = new Set();
  for (const m of res.body.matchAll(/\bid=["']([^"']+)["']/gi)) ids.add(m[1]);
  for (const hash of meta.hashes) {
    let decoded = hash;
    try {
      decoded = decodeURIComponent(hash);
    } catch {}
    if (!ids.has(hash) && !ids.has(decoded)) {
      missingAnchors.push({ from: meta.from, href: `${pageKey}#${hash}` });
    }
  }
});

// External social / contact spot check from home
const home = await get(`${base}/`);
if (home.body) {
  const externals = [...new Set(
    [...home.body.matchAll(/href="(https?:\/\/[^"]+)"/gi)].map((m) => m[1]).filter((h) => !h.includes("thekpiplus.com")),
  )];
  await mapPool(externals, 4, async (href) => {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(href, { method: "GET", redirect: "follow", signal: controller.signal, headers: { "user-agent": "KPI-Plus-QA-Deep/1.0" } });
      clearTimeout(t);
      if (!res.ok && res.status !== 999 && res.status !== 403) {
        externalFails.push({ href, status: res.status });
      }
    } catch (err) {
      externalFails.push({ href, status: 0, error: String(err.message || err) });
    }
  });
}

const report = {
  base,
  checkedAt: new Date().toISOString(),
  summary: {
    routes: routes.length,
    pageFails: pageFails.length,
    linkFails: linkFails.length,
    doubleLocale: doubleLocale.length,
    missingAnchors: missingAnchors.length,
    externalFails: externalFails.length,
  },
  pageFails,
  linkFails,
  doubleLocale: [...new Map(doubleLocale.map((d) => [`${d.from}|${d.href}`, d])).values()],
  missingAnchors,
  externalFails,
};

fs.writeFileSync(path.join(root, "scripts", "qa-link-audit-deep-report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.summary, null, 2));
if (pageFails.length) console.log("PAGE FAILS", pageFails);
if (linkFails.length) console.log("LINK FAILS", linkFails.slice(0, 30));
if (doubleLocale.length) console.log("DOUBLE LOCALE", report.doubleLocale);
if (missingAnchors.length) console.log("MISSING ANCHORS", missingAnchors.slice(0, 40));
if (externalFails.length) console.log("EXTERNAL", externalFails);
process.exit(pageFails.length || linkFails.length || doubleLocale.length ? 1 : 0);
