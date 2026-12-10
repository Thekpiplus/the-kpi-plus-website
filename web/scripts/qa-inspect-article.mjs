import fs from "node:fs";

const path = process.argv[2] || `${process.env.TEMP}/kpi-parity.html`;
const h = fs.readFileSync(path, "utf8");
const art = h.match(/<article[\s\S]*?<\/article>/);
if (!art) {
  console.log("no article");
  process.exit(1);
}
const a = art[0];
console.log("article bytes", a.length);
console.log("h2 in article", (a.match(/<h2/g) || []).length);
const take = a.match(/kpi-article-takeaway[\s\S]*?<\/aside>/);
const takeText = take ? take[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
console.log("takeaway start:", takeText.slice(0, 280));
console.log("takeaway has json:", /\[\{\s*"type"/.test(takeText));
const h2s = [...a.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
console.log("h2s:", h2s);
const prose = a.match(/class="kpi-article-prose"[\s\S]*?<\/div>\s*(?:<aside|<\/div>)/);
console.log("prose text len", prose ? prose[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length : 0);
