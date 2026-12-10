const url = process.argv[2] || "https://thekpiplus.com/en/solutions/hotel-ai-automation";
const res = await fetch(url);
const html = await res.text();
const hrefs = [...html.matchAll(/href="([^"]*audit[^"]*)"/gi)].map((m) => m[1]);
console.log("status", res.status);
console.log([...new Set(hrefs)].join("\n"));
const doubles = [...html.matchAll(/href="([^"]*\/(en|ru|zh)\/\2[^"]*)"/g)].map((m) => m[1]);
console.log("doubles", [...new Set(doubles)]);
