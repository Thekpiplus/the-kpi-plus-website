import fs from "node:fs";
const file = process.argv[2];
const html = fs.readFileSync(file, "utf8");
const hrefs = [...html.matchAll(/href="([^"]*audit[^"]*)"/gi)].map((m) => m[1]);
console.log([...new Set(hrefs)].join("\n") || "(none)");
const bad = [...html.matchAll(/href="([^"]*\/(en|ru|zh)\/\2[^"]*)"/g)].map((m) => m[1]);
console.log("double", [...new Set(bad)]);
