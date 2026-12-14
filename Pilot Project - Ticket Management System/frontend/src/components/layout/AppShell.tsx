"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { useUIStore } from "@/store/useUIStore";
import type { Department, User } from "@/types";
import { CreateTicketModal } from "../tickets/CreateTicketModal";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";

interface AppShellProps {
  user: User;
  children: React.ReactNode;
  departments: Department[];
}

export function AppShell({ user, children, departments }: AppShellProps) {
  const setUser = useAuthStore((state) => state.setUser);
  const { createModalOpen, setCreateModalOpen } = useUIStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Server Component se aaya fresh user Zustand store me hydrate karein
  useEffect(() => {
    setUser(user);
  }, [user, setUser]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <TopNav
        user={user}
        onMobileMenuOpen={() => setMobileMenuOpen(true)}
        onCreateClick={() => setCreateModalOpen(true)}
      />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          user={user}
          mobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
        <CreateTicketModal
          open={createModalOpen}
          onOpenChange={setCreateModalOpen}
          departments={departments}
        />
      </div>
    </div>
  );
}
