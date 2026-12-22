import { NextResponse, type NextRequest } from "next/server";
import { getHomeRoute } from "@/lib/routes";
import { API_URL } from "@/lib/server-api";
import type { Role } from "@/types";

// Cross-domain OAuth callback (works on both localhost and Vercel <-> Render):
// Exchanges the 60s code server-to-server and sets HttpOnly cookies on the frontend origin.
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const origin = req.nextUrl.origin;

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?error=Missing+OAuth+exchange+code", origin)
    );
  }

  try {
    const res = await fetch(`${API_URL}/auth/oauth/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      cache: "no-store",
    });

    const data = (await res.json().catch(() => ({}))) as {
      user?: { role: Role };
      token?: string;
      refreshToken?: string;
      message?: string;
    };

    if (!res.ok || !data.token || !data.refreshToken || !data.user) {
      const msg = encodeURIComponent(data.message ?? "Google sign-in failed");
      return NextResponse.redirect(new URL(`/login?error=${msg}`, origin));
    }

    const targetPath = getHomeRoute(data.user.role);
    const response = NextResponse.redirect(new URL(targetPath, origin));
    const baseOptions = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
    };

    response.cookies.set("token", data.token, {
      ...baseOptions,
      maxAge: 15 * 60,
    });
    response.cookies.set("refreshToken", data.refreshToken, {
      ...baseOptions,
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch {
    return NextResponse.redirect(
      new URL("/login?error=Unable+to+complete+Google+sign-in", origin)
    );
  }
}
