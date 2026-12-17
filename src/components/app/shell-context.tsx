"use client";

import { createContext, useContext } from "react";
import type { PlanTier } from "@/lib/supabase/types";

export type ShellInfo = {
  mode: "live" | "demo";
  user: { name: string; email: string; avatarUrl: string | null };
  organisationName: string;
  tier: PlanTier;
  isPlatformAdmin: boolean;
  unread: number;
};

const ShellContext = createContext<ShellInfo | null>(null);

export function ShellProvider({ value, children }: { value: ShellInfo; children: React.ReactNode }) {
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used inside ShellProvider");
  return ctx;
}
