import { NextResponse, type NextRequest } from "next/server";
import { appendVary, HOMEPAGE_LINK_HEADER, isPrivateAgentPath, prefersMarkdown } from "@/lib/agents/http";

const publicExact = new Set(["/admin", "/admin/forgot", "/dashboard/login", "/dashboard/forgot", "/crm/login", "/crm/forgot", "/partners/login", "/partners/apply"]);

function withHomepageDiscovery(request: NextRequest, response: NextResponse) {
  const { pathname } = request.nextUrl;
  if (pathname === "/" || pathname === "") {
    response.headers.set("Link", HOMEPAGE_LINK_HEADER);
  }
  if (!isPrivateAgentPath(pathname)) {
    appendVary(response.headers, "Accept");
  }
  return response;
}

function markdownRewrite(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const { pathname } = request.nextUrl;
  if (!prefersMarkdown(request.headers.get("accept"))) return null;
  if (isPrivateAgentPath(pathname)) return null;
  if (
    pathname === "/llms.txt" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/mcp" ||
    pathname.startsWith("/.well-known/") ||
    pathname.startsWith("/insights/rss.xml")
  ) {
    return null;
  }

  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? "/agent-markdown" : `/agent-markdown${pathname}`;
  const rewritten = NextResponse.rewrite(url);
  rewritten.headers.set("Vary", "Accept");
  if (pathname === "/") rewritten.headers.set("Link", HOMEPAGE_LINK_HEADER);
  return rewritten;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-crm-path", pathname);
  requestHeaders.set("x-crm-search", request.nextUrl.search);

  const markdown = markdownRewrite(request);
  if (markdown) return markdown;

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

  return withHomepageDiscovery(request, NextResponse.next({ request: { headers: requestHeaders } }));
}

export const config = {
  matcher: ["/", "/((?!_next/static|_next/image|media/|brand/|fonts/|favicon).*)"],
};
