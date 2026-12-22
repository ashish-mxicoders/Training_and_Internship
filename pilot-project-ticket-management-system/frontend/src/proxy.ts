import { NextResponse, type NextRequest } from "next/server";
import { canAccessPath, getHomeRoute } from "@/lib/routes";
import type { Role } from "@/types";

const PUBLIC_PATHS = ["/login", "/register", "/auth/callback"];
const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:5000/api";

interface DecodedToken {
  role?: Role;
  exp?: number;
}

// Edge/Proxy pe UX routing ke liye JWT payload decode (asli verification Express pe hoti hai)
function decodeToken(token: string): DecodedToken | null {
  try {
    const payloadBase64 = token.split(".")[1];
    if (!payloadBase64) return null;
    const json = Buffer.from(payloadBase64, "base64url").toString("utf-8");
    return JSON.parse(json) as DecodedToken;
  } catch {
    return null;
  }
}

function isTokenExpired(decoded: DecodedToken | null): boolean {
  if (!decoded?.exp) return true;
  return decoded.exp * 1000 <= Date.now() + 5000;
}

export async function proxy(req: NextRequest) {
  let token = req.cookies.get("token")?.value;
  const refreshToken = req.cookies.get("refreshToken")?.value;
  const { pathname, searchParams } = req.nextUrl;
  const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));

  // Allow /auth/callback unconditionally (cross-domain OAuth exchange sets cookies there)
  if (pathname.startsWith("/auth/callback")) {
    return NextResponse.next();
  }

  // Prevent infinite redirect loops when backend returned 401 on a stale/rotated JWT_SECRET cookie
  if (pathname.startsWith("/login") && searchParams.get("expired") === "1") {
    const res = NextResponse.next();
    res.cookies.delete("token");
    res.cookies.delete("refreshToken");
    return res;
  }

  let decoded = token ? decodeToken(token) : null;
  let refreshedPair: { token: string; refreshToken: string } | null = null;

  // Agar access token missing/expired hai par refreshToken hai -> silently rotate & refresh!
  if ((!token || isTokenExpired(decoded)) && refreshToken) {
    try {
      const refreshRes = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });

      if (refreshRes.ok) {
        const data = (await refreshRes.json()) as {
          token?: string;
          refreshToken?: string;
        };
        if (data.token && data.refreshToken) {
          token = data.token;
          decoded = decodeToken(token);
          refreshedPair = { token: data.token, refreshToken: data.refreshToken };
        }
      }
    } catch {
      // Backend unreachable -> fall through
    }
  }

  const hasValidAccess = Boolean(token && decoded && !isTokenExpired(decoded));
  const isServerAction = req.headers.has("next-action");

  // 1. Bina valid auth ke protected route access ho -> /login
  // IMPORTANT: Server Action POST requests ko HTML redirect mat do ("unexpected response" error aata hai!)
  if (!isPublicPath && !hasValidAccess) {
    if (isServerAction) {
      return NextResponse.next();
    }
    const res = NextResponse.redirect(new URL("/login", req.url));
    res.cookies.delete("token");
    res.cookies.delete("refreshToken");
    return res;
  }

  // 2. Logged-in user ke liye role-aware routing aur guards
  if (hasValidAccess && decoded?.role && !isServerAction) {
    if (isPublicPath) {
      return NextResponse.redirect(new URL(getHomeRoute(decoded.role), req.url));
    }
    if (!canAccessPath(decoded.role, pathname)) {
      return NextResponse.redirect(new URL(getHomeRoute(decoded.role), req.url));
    }
  }

  // Agar token silently refresh hua hai toh request headers + response cookies dono update karo
  if (refreshedPair) {
    const requestHeaders = new Headers(req.headers);
    req.cookies.set("token", refreshedPair.token);
    req.cookies.set("refreshToken", refreshedPair.refreshToken);
    requestHeaders.set("cookie", req.cookies.toString());

    const res = NextResponse.next({ request: { headers: requestHeaders } });
    const cookieBase = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
    };
    res.cookies.set("token", refreshedPair.token, { ...cookieBase, maxAge: 15 * 60 });
    res.cookies.set("refreshToken", refreshedPair.refreshToken, {
      ...cookieBase,
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
