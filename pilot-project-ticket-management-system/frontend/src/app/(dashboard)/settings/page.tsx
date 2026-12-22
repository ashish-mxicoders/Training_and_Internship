import { redirect } from "next/navigation";
import { SettingsView } from "@/components/settings/SettingsView";
import { serverFetch } from "@/lib/server-api";
import type { User } from "@/types";

export default async function SettingsPage() {
  const { ok, data } = await serverFetch<{ user?: User }>("/auth/me");
  if (!ok || !data.user) {
    redirect("/login?expired=1");
  }

  return <SettingsView user={data.user} />;
}
