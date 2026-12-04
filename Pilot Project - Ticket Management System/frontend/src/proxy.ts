import { NextResponse, type NextRequest } from "next/server";
import { canAccessPath, getHomeRoute } from "@/lib/routes";
import type { Role } from "@/types";

// Sirf ye routes bina login ke accessible hain; baaki sab by-default protected hain
const PUBLIC_PATHS = ["/login", "/register"];

// Edge/Proxy pe sirf UX routing ke liye JWT payload decode (asli verification Express pe hoti hai)
function decodeRoleFromToken(token: string): Role | null {
  try {
    const payloadBase64 = token.split(".")[1];
    if (!payloadBase64) return null;
    const json = Buffer.from(payloadBase64, "base64url").toString("utf-8");
    const parsed = JSON.parse(json) as { role?: Role };
    return parsed.role ?? null;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  const { pathname } = req.nextUrl;
  const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));

  // 1. Bina auth cookie ke protected route access ho -> /login
  if (!isPublicPath && !token) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // 2. Logged-in user ke liye role-aware routing aur guards
  if (token) {
    const role = decodeRoleFromToken(token);
    if (isPublicPath && role) {
      return NextResponse.redirect(new URL(getHomeRoute(role), req.url));
    }
    if (!isPublicPath && role && !canAccessPath(role, pathname)) {
      return NextResponse.redirect(new URL(getHomeRoute(role), req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
