"use client";
import type { User } from "@/types";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  TicketCheck,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth.action";
import { useAuthStore } from "@/store/useAuthStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

interface TopNavProps {
  user: User;
  onMobileMenuOpen: () => void;
  onCreateClick: () => void;
}

export function TopNav({ user, onMobileMenuOpen, onCreateClick }: TopNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clearUser = useAuthStore((state) => state.clearUser);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const urlSearch = searchParams.get("search") ?? "";
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [topSearch, setTopSearch] = useState(urlSearch);

  // URL me search param badle (e.g. Clear button se) toh TopNav input sync rakho (React 19 safe)
  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setTopSearch(urlSearch);
  }

  // Live debounced search from TopNav -> /tickets?search=...
  useEffect(() => {
    const trimmed = topSearch.trim();
    const currentSearch = searchParams.get("search") ?? "";
    if (trimmed === currentSearch) return;

    const timer = setTimeout(() => {
      const params = new URLSearchParams(
        pathname === "/tickets" ? searchParams.toString() : ""
      );
      if (trimmed) {
        params.set("search", trimmed);
      } else {
        params.delete("search");
      }
      params.set("page", "1");
      const qs = params.toString();
      router.push(qs ? `/tickets?${qs}` : "/tickets");
    }, 300);

    return () => clearTimeout(timer);
  }, [topSearch, pathname, router, searchParams]);

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  async function handleLogout() {
    clearUser();
    await logoutAction();
  }

  return (
    <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between border-b border-border bg-background px-3 md:px-4">
      {/* Left: Mobile menu toggle + Brand */}
      <div className="flex items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 md:hidden"
          onClick={onMobileMenuOpen}
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <Link
          href="/tickets"
          className="flex items-center gap-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:opacity-90 transition-opacity"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded bg-primary text-primary-foreground">
            <TicketCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            Pilot Desk
          </span>
        </Link>
      </div>

      {/* Center: Compact Search + Global Create CTA */}
      <div className="flex items-center gap-2">
        <div className="relative hidden sm:block w-56 lg:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search tickets..."
            value={topSearch}
            onChange={(e) => setTopSearch(e.target.value)}
            className="h-8 pl-8 pr-7 text-xs bg-muted/50"
            aria-label="Search tickets"
          />
          {topSearch && (
            <button
              type="button"
              onClick={() => setTopSearch("")}
              aria-label="Clear top search"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Button
          size="sm"
          className="h-8 gap-1 px-2.5 text-xs font-medium"
          onClick={onCreateClick}
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden xs:inline sm:inline">Create</span>
        </Button>
      </div>

      {/* Right: Theme Toggle + User Menu */}
      <div className="flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          aria-label="Toggle color theme"
        >
          {mounted && resolvedTheme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-8 gap-2 px-1.5"
              aria-label="User menu"
            >
              <Avatar className="h-6 w-6">
                {user?.avatarUrl && (
                  <AvatarImage
                    src={user.avatarUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                  />
                )}
                <AvatarFallback className="bg-primary/15 text-[11px] font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden md:inline-block max-w-[120px] truncate text-xs font-medium">
                {user?.name ?? "User"}
              </span>
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold truncate">{user?.name}</p>
                  {user?.role && (
                    <Badge
                      variant="secondary"
                      className="text-[10px] px-1.5 py-0"
                    >
                      {user.role}
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {user?.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="cursor-pointer text-xs">
              <Link href="/settings">
                <Settings className="mr-2 h-3.5 w-3.5" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={handleLogout}
              className="cursor-pointer text-xs"
            >
              <LogOut className="mr-2 h-3.5 w-3.5" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
