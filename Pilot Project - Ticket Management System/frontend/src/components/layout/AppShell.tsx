"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import type { User } from "@/types";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";

interface AppShellProps {
  user: User;
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const setUser = useAuthStore((state) => state.setUser);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Server Component se aaya fresh user Zustand store me hydrate karein
  useEffect(() => {
    setUser(user);
  }, [user, setUser]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNav user={user} onMobileMenuOpen={() => setMobileMenuOpen(true)} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          user={user}
          mobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
