import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "__session";

/**
 * Optimistic check only: signed-out visitors to private pages go to /login.
 * Every API route and data read still verifies the user itself.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/meetings/:path*", "/record/:path*", "/upload/:path*", "/settings/:path*"],
};
