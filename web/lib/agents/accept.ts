type AcceptEntry = { type: string; q: number };

function parseAccept(header: string | null): AcceptEntry[] {
  if (!header) return [];
  return header
    .split(",")
    .map((part) => {
      const [rawType, ...params] = part.trim().split(";");
      const type = rawType.trim().toLowerCase();
      if (!type) return null;
      const qParam = params.map((item) => item.trim()).find((item) => item.startsWith("q="));
      const q = qParam ? Number(qParam.slice(2)) : 1;
      return { type, q: Number.isFinite(q) ? q : 0 };
    })
    .filter((item): item is AcceptEntry => Boolean(item));
}

function qualityFor(entries: AcceptEntry[], mime: string) {
  const exact = entries.find((item) => item.type === mime);
  if (exact) return exact.q;
  const [type] = mime.split("/");
  const wildcard = entries.find((item) => item.type === `${type}/*` || item.type === "*/*");
  return wildcard?.q ?? 0;
}

/** True when the client asked for Markdown and did not rank HTML higher. */
export function prefersMarkdown(acceptHeader: string | null) {
  const entries = parseAccept(acceptHeader);
  const markdownListed = entries.some((item) => item.type === "text/markdown" || item.type === "text/x-markdown");
  if (!markdownListed) return false;
  const markdown = Math.max(qualityFor(entries, "text/markdown"), qualityFor(entries, "text/x-markdown"));
  const htmlListed = entries.some((item) => item.type === "text/html" || item.type === "application/xhtml+xml");
  if (!htmlListed) return markdown > 0;
  const html = Math.max(qualityFor(entries, "text/html"), qualityFor(entries, "application/xhtml+xml"));
  return markdown > 0 && markdown >= html;
}
