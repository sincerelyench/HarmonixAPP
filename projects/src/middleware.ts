import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Keep cookie name inlined — do not import ha2-auth (Node-only deps) into Edge middleware.
const HA2_SESSION_COOKIE = "ha2_session";
const AUTH_ROUTES = ["/login", "/register"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(HA2_SESSION_COOKIE)?.value);

  // Unauthenticated users hitting app root should land on login immediately.
  // Avoids the dark client-only spinner that looks like a black screen.
  if (!hasSession && (pathname === "/" || pathname === "")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Authenticated users shouldn't stay on auth screens.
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
