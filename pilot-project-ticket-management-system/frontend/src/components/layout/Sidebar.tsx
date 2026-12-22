"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Ticket,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

import { useUIStore } from "@/store/useUIStore";
import type { User, Role } from "@/types";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Tickets",
    href: "/tickets",
    icon: Ticket,
    roles: ["USER", "AGENT", "SUPERVISOR", "ADMIN"],
  },
  {
    label: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    roles: ["SUPERVISOR", "ADMIN"],
  },
  {
    label: "Admin Panel",
    href: "/admin",
    icon: ShieldCheck,
    roles: ["SUPERVISOR", "ADMIN"],
  },
];

interface SidebarProps {
  user: User;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({ user, mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar } = useUIStore();

  const visibleItems = NAV_ITEMS.filter((item) =>
    user?.role ? item.roles.includes(user.role) : item.href === "/tickets",
  );

  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between bg-sidebar text-sidebar-foreground">
      <div className="space-y-1 p-2">
        {isMobile && (
          <div className="mb-2 flex items-center justify-between border-b border-sidebar-border pb-2 px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Navigation
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onMobileClose}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={isMobile ? onMobileClose : undefined}
              title={!isMobile && sidebarCollapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded px-2.5 py-2 text-xs font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/80 hover:bg-muted hover:text-sidebar-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-0",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>{item.label}</span>}
            </Link>
          );
        })}
      </div>

      {/* Desktop collapse toggle */}
      {!isMobile && (
        <div className="border-t border-sidebar-border p-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSidebar}
            className={cn(
              "w-full h-8 text-xs text-muted-foreground hover:text-foreground",
              sidebarCollapsed ? "justify-center px-0" : "justify-start gap-2",
            )}
            aria-label={
              sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
            }
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex shrink-0 flex-col border-r border-sidebar-border transition-all duration-200",
          sidebarCollapsed ? "w-14" : "w-56",
        )}
      >
        {navContent(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-60 border-r border-sidebar-border shadow-lg">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
