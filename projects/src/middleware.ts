import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Keep cookie names inlined — do not import ha2-auth (Node-only deps) into Edge middleware.
const HA2_SESSION_COOKIE = "ha2_session";
const HA2_GUEST_SESSION_COOKIE = "ha2_guest_session";
const AUTH_ROUTES = ["/login", "/register"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(HA2_SESSION_COOKIE)?.value);
  const hasGuestSession = Boolean(
    request.cookies.get(HA2_GUEST_SESSION_COOKIE)?.value,
  );

  // Visitors without any session start the pre-registration onboarding directly.
  // Guest cookies count as a session so completed guests are not bounced back.
  if (!hasSession && !hasGuestSession && (pathname === "/" || pathname === "")) {
    const url = request.nextUrl.clone();
    url.pathname = "/onboarding";
    return NextResponse.redirect(url);
  }

  // Authenticated users shouldn't stay on auth screens (guests may register/login).
  if (hasSession && AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|public).*)"],
};
