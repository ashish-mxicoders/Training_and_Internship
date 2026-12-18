import type { Role } from "@/types";

// Har role ka default landing page (ek hi jagah centralized)
export function getHomeRoute(role: Role): string {
  if (role === "ADMIN" || role === "SUPERVISOR") {
    return "/analytics";
  }
  return "/tickets";
}

// Route-level permission check (Edge/Proxy UX guard ke liye; real security backend RBAC pe hoti hai)
export function canAccessPath(role: Role, pathname: string): boolean {
  if (pathname.startsWith("/admin")) {
    return role === "ADMIN" || role === "SUPERVISOR";
  }
  if (pathname.startsWith("/analytics")) {
    return role === "ADMIN" || role === "SUPERVISOR";
  }
  return true;
}
