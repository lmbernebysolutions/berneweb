import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const PROD_HOSTS = new Set(["bernebysolutions.de", "www.bernebysolutions.de"]);
const BLOCKED_TEST_ROUTES = [/^\/socials(?:\/|$|-)/i, /^\/visitenkarten-a4-vergleich(?:\/|$|-)/i];
const PREVIEW_STARTSEITE_ROOT = "/preview/dd061efeb680795a55414d75419075a3";

function isStaticOrSystemPath(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/llms.txt"
  );
}

function isMobileClient(request: NextRequest): boolean {
  const chMobile = request.headers.get("sec-ch-ua-mobile");
  if (chMobile === "?1") return true;
  if (chMobile === "?0") return false;

  const ua = request.headers.get("user-agent") ?? "";
  // Phones → mobile mockup; tablets/desktops → desktop mockup.
  return /Android.+Mobile|iPhone|iPod|BlackBerry|IEMobile|Opera Mini|webOS/i.test(ua);
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Hidden startseite mockup: one URL, auto Desktop vs Mobil (UA / Client Hint).
  // Keep the public URL stable; rewrite to the matching static HTML asset.
  if (pathname === PREVIEW_STARTSEITE_ROOT || pathname === `${PREVIEW_STARTSEITE_ROOT}/`) {
    const url = request.nextUrl.clone();
    url.pathname = `${PREVIEW_STARTSEITE_ROOT}/${isMobileClient(request) ? "mobile" : "desktop"}.html`;
    const response = NextResponse.rewrite(url);
    response.headers.set("Accept-CH", "Sec-CH-UA-Mobile");
    response.headers.set("Vary", "User-Agent, Sec-CH-UA-Mobile");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return response;
  }

  if (process.env.NODE_ENV !== "production") {
    return NextResponse.next();
  }

  const hostname = request.nextUrl.hostname.toLowerCase();

  if (!PROD_HOSTS.has(hostname) || isStaticOrSystemPath(pathname)) {
    return NextResponse.next();
  }

  const isBlockedRoute = BLOCKED_TEST_ROUTES.some((pattern) => pattern.test(pathname));
  if (isBlockedRoute) {
    return new NextResponse("Not Found", { status: 404 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/:path*"],
};

