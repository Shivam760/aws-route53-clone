import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/hosted-zones",
  "/traffic-policies",
  "/health-checks",
  "/resolver",
  "/profiles",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookieName = process.env.SESSION_COOKIE_NAME ?? "r53_session";
  const hasSessionCookie = Boolean(request.cookies.get(sessionCookieName)?.value);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !hasSessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  runtime: "nodejs",
  matcher: [
    "/dashboard/:path*",
    "/hosted-zones/:path*",
    "/traffic-policies/:path*",
    "/health-checks/:path*",
    "/resolver/:path*",
    "/profiles/:path*",
  ],
};
