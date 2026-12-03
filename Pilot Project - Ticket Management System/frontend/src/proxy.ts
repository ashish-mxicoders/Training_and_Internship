import { NextResponse, type NextRequest } from "next/server";

// Sirf ye routes bina login ke accessible hain; baaki sab by-default protected hain!
const PUBLIC_PATHS = ["/login", "/register"];

export function proxy(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  const { pathname } = req.nextUrl;

  const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));

  // 1. Agar route public nahi hai aur token missing hai -> /login bhejo
  if (!isPublicPath && !token) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // 2. Agar user already logged in hai aur /login ya /register khol raha hai -> /tickets bhejo
  if (isPublicPath && token) {
    return NextResponse.redirect(new URL("/tickets", req.url));
  }

  return NextResponse.next();
}

// Next.js static files, images, aur favicon ko chhod kar sab routes pe proxy chalega
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
