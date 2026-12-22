
import { create } from "zustand";

export type TicketViewMode = "list" | "board";

interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;

  createModalOpen: boolean;
  setCreateModalOpen: (open: boolean) => void;

  ticketView: TicketViewMode;
  setTicketView: (view: TicketViewMode) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  createModalOpen: false,
  setCreateModalOpen: (open) => set({ createModalOpen: open }),

  ticketView: "list",
  setTicketView: (ticketView) => set({ ticketView }),
}));
