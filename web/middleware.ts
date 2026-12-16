import { NextResponse, type NextRequest } from "next/server";

const publicExact = new Set(["/admin", "/admin/forgot", "/dashboard/login", "/dashboard/forgot", "/crm/login", "/crm/forgot", "/partners/login", "/partners/apply"]);

const AGENT_LINK =
  '</llms.txt>; rel="describedby"; type="text/plain", </.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"';

const PRIVATE_PREFIXES = ["/admin", "/dashboard", "/partners", "/crm", "/login", "/api", "/mcp", "/agent-markdown"];

const PASS_HEADER = "x-kpi-agent-pass";

function isPrivatePath(pathname: string) {
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function prefersMarkdown(accept: string | null) {
  if (!accept) return false;
  let markdownQ = -1;
  let htmlQ = -1;
  for (const part of accept.split(",")) {
    const [rawType, ...params] = part.trim().split(";");
    const type = rawType.trim().toLowerCase();
    const qParam = params.find((item) => item.trim().startsWith("q="));
    const q = qParam ? Number(qParam.trim().slice(2)) : 1;
    if (!Number.isFinite(q)) continue;
    if (type === "text/markdown" || type === "application/markdown") markdownQ = Math.max(markdownQ, q);
    if (type === "text/html" || type === "application/xhtml+xml") htmlQ = Math.max(htmlQ, q);
  }
  return markdownQ > 0 && markdownQ >= htmlQ;
}

function isPublicDocumentPath(pathname: string) {
  if (isPrivatePath(pathname)) return false;
  if (pathname.startsWith("/.well-known/")) return false;
  if (pathname === "/llms.txt" || pathname === "/robots.txt" || pathname === "/sitemap.xml") return false;
  if (/\.[a-z0-9]{2,8}$/i.test(pathname)) return false;
  return true;
}

function shouldNegotiateMarkdown(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (!isPublicDocumentPath(request.nextUrl.pathname)) return false;
  return prefersMarkdown(request.headers.get("accept"));
}

function isHomepage(pathname: string) {
  return pathname === "/" || pathname === "/en" || pathname === "/ru" || pathname === "/zh";
}

function appendAcceptVary(headers: Headers) {
  const current = headers.get("vary");
  if (!current) {
    headers.set("Vary", "Accept");
    return;
  }
  if (!current.toLowerCase().split(",").map((part) => part.trim()).includes("accept")) {
    headers.set("Vary", `${current}, Accept`);
  }
}

function shouldStampHtmlVary(request: NextRequest) {
  if (request.headers.get(PASS_HEADER) === "1") return false;
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (!isPublicDocumentPath(request.nextUrl.pathname)) return false;
  if (request.headers.get("rsc") || request.headers.get("next-router-prefetch")) return false;
  const dest = request.headers.get("sec-fetch-dest");
  if (dest && dest !== "document") return false;
  return true;
}

function loopbackUrl(request: NextRequest) {
  const url = new URL(request.url);
  const port = process.env.PORT || url.port || "3000";
  url.protocol = "http:";
  url.hostname = "127.0.0.1";
  url.port = port;
  return url;
}

async function stampHtmlResponse(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PASS_HEADER, "1");
  headers.delete("accept-encoding");
  const host = request.headers.get("host");
  if (host) headers.set("host", host);
  const upstream = await fetch(loopbackUrl(request), {
    method: request.method,
    headers,
    redirect: "manual",
  });
  const responseHeaders = new Headers(upstream.headers);
  appendAcceptVary(responseHeaders);
  if (isHomepage(request.nextUrl.pathname)) {
    responseHeaders.set("Link", AGENT_LINK);
  }
  return new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

function withAgentHeaders(response: NextResponse, pathname: string) {
  if (isHomepage(pathname)) {
    response.headers.set("Link", AGENT_LINK);
  }
  appendAcceptVary(response.headers);
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (shouldNegotiateMarkdown(request)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/agent-markdown" : `/agent-markdown${pathname}`;
    const rewritten = NextResponse.rewrite(url);
    rewritten.headers.set("Vary", "Accept");
    if (isHomepage(pathname)) rewritten.headers.set("Link", AGENT_LINK);
    return rewritten;
  }

  if (shouldStampHtmlVary(request)) {
    try {
      return await stampHtmlResponse(request);
    } catch {
      // Fall through to the normal response if the local round-trip fails.
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-crm-path", pathname);
  requestHeaders.set("x-crm-search", request.nextUrl.search);

  if (pathname === "/crm" || pathname.startsWith("/crm/")) {
    if (pathname === "/crm/login" || pathname === "/crm/forgot") {
      return NextResponse.redirect(new URL(pathname === "/crm/forgot" ? "/admin/forgot" : "/admin", request.url));
    }
    const target = pathname.replace(/^\/crm(?=\/|$)/, "/dashboard");
    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.redirect(url);
  }

  if (pathname === "/dashboard/login" || pathname === "/dashboard/forgot") {
    return NextResponse.redirect(new URL(pathname === "/dashboard/forgot" ? "/admin/forgot" : "/admin", request.url));
  }

  if (pathname === "/partners/apply") {
    return NextResponse.redirect(new URL("/partner#apply", request.url));
  }

  if (pathname.startsWith("/partners") || pathname.startsWith("/api/partners") || pathname.startsWith("/dashboard") || pathname.startsWith("/api/crm")) {
    const isPublic =
      publicExact.has(pathname) ||
      pathname.startsWith("/admin/reset") ||
      pathname.startsWith("/dashboard/reset") ||
      pathname.startsWith("/api/crm/login") ||
      pathname.startsWith("/api/partners/login") ||
      pathname.startsWith("/api/crm/setup") ||
      pathname.startsWith("/api/crm/device") ||
      pathname.startsWith("/api/crm/forgot") ||
      pathname.startsWith("/api/crm/reset");
    if (!isPublic && !request.cookies.get("crm_session") && (pathname.startsWith("/api/crm") || pathname.startsWith("/api/partners"))) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    if (!isPublic && !request.cookies.get("crm_session") && (pathname.startsWith("/dashboard") || pathname.startsWith("/partners"))) {
      return NextResponse.redirect(new URL(pathname.startsWith("/partners") ? "/partners/login" : "/admin", request.url));
    }
  }

  return withAgentHeaders(NextResponse.next({ request: { headers: requestHeaders } }), pathname);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|media/|brand/|fonts/|favicon\\.svg|favicon\\.webp).*)"],
};
