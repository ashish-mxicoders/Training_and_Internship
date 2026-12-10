"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import type { User } from "@/types";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";
import { CreateTicketModal } from "../tickets/CreateTicketModal";
import type { Department } from "@/types";

interface AppShellProps {
  user: User;
  children: React.ReactNode;
  departments: Department[];
}

export function AppShell({ user, children, departments }: AppShellProps) {
  const setUser = useAuthStore((state) => state.setUser);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  // Server Component se aaya fresh user Zustand store me hydrate karein
  useEffect(() => {
    setUser(user);
  }, [user, setUser]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNav
        user={user}
        onMobileMenuOpen={() => setMobileMenuOpen(true)}
        onCreateClick={() => setCreateOpen(true)}
      />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          user={user}
          mobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
        <CreateTicketModal
          open={createOpen}
          onOpenChange={setCreateOpen}
          departments={departments}
        />
      </div>
    </div>
  );
}
