import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PATHS = ["/tickets", "/analytics", "/admin"];
const AUTH_PATHS = ["/login", "/register"];

export function middleware(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  const { pathname } = req.nextUrl;

  const isProtected = PROTECTED_PATHS.some((path) => pathname.startsWith(path));
  const isAuthPage = AUTH_PATHS.some((path) => pathname.startsWith(path));

  // Bina auth cookie ke protected route access ho toh /login par bhejo
  if (isProtected && !token) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // Already logged-in user /login ya /register khole toh /tickets par bhejo
  if (isAuthPage && token) {
    return NextResponse.redirect(new URL("/tickets", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/tickets/:path*", "/analytics/:path*", "/admin/:path*", "/login", "/register"],
};
