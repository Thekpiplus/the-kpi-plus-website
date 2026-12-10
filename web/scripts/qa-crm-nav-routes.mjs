import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shell = fs.readFileSync(path.join(root, "components/crm/CrmShell.tsx"), "utf8");
const hrefs = [...shell.matchAll(/href:\s*"(\/dashboard[^"?]*)/g)].map((m) => m[1]);
const unique = [...new Set(hrefs)].sort();

function hasPage(route) {
  const rel = route.replace(/^\//, "");
  const candidates = [
    path.join(root, "app", rel, "page.tsx"),
    path.join(root, "app", rel, "page.ts"),
  ];
  // dynamic [id] segments: if exact missing, accept parent/[id]/page
  if (candidates.some((p) => fs.existsSync(p))) return true;
  const parts = rel.split("/");
  for (let i = parts.length - 1; i >= 1; i--) {
    const dyn = [...parts.slice(0, i), "[id]", ...parts.slice(i + 1)];
    // only try replacing last segment with [id]/[slug]
    const tryIds = [
      path.join(root, "app", ...parts.slice(0, i), "[id]", "page.tsx"),
      path.join(root, "app", ...parts.slice(0, i), "[slug]", "page.tsx"),
    ];
    if (tryIds.some((p) => fs.existsSync(p)) && i === parts.length - 1) return true;
  }
  return false;
}

const missing = unique.filter((h) => !hasPage(h));
console.log("CRM nav routes", unique.length);
console.log("missing", missing.length);
for (const m of missing) console.log(" ", m);
