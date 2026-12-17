import { NextResponse, type NextRequest } from "next/server";
import { prefersMarkdown } from "@/lib/agents/accept";
import { agentLinkHeader } from "@/lib/agents/http";
import { isMarkdownDocumentPath, normalizePublicPath, wantsMarkdownSuffix } from "@/lib/agents/paths";

const publicExact = new Set(["/admin", "/admin/forgot", "/dashboard/login", "/dashboard/forgot", "/crm/login", "/crm/forgot", "/partners/login", "/partners/apply"]);

function withAgentHeaders(response: NextResponse, pathname: string) {
  if (!isMarkdownDocumentPath(pathname) && pathname !== "/") return response;
  response.headers.set("Link", agentLinkHeader(normalizePublicPath(pathname)));
  response.headers.set("Vary", "Accept");
  return response;
}

function markdownRewrite(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (!isMarkdownDocumentPath(pathname) && !wantsMarkdownSuffix(pathname)) return null;
  if (!wantsMarkdownSuffix(pathname) && !prefersMarkdown(request.headers.get("accept"))) return null;
  const sourcePath = normalizePublicPath(pathname);
  const url = request.nextUrl.clone();
  url.pathname = sourcePath === "/" ? "/agent-markdown/index" : `/agent-markdown${sourcePath}`;
  url.search = "";
  const rewritten = NextResponse.rewrite(url);
  rewritten.headers.set("Link", agentLinkHeader(sourcePath));
  rewritten.headers.set("Vary", "Accept");
  return rewritten;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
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

  const markdown = markdownRewrite(request);
  if (markdown) return markdown;

  return withAgentHeaders(NextResponse.next({ request: { headers: requestHeaders } }), pathname);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|media/|brand/|fonts/|favicon\\.webp|favicon\\.svg).*)"],
};
