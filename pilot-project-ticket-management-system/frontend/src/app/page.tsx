import { redirect } from "next/navigation";
import { getHomeRoute } from "@/lib/routes";
import { serverFetch } from "@/lib/server-api";
import type { User } from "@/types";

export default async function HomePage() {
  const { ok, data } = await serverFetch<{ user?: User }>("/auth/me");

  if (!ok || !data.user) {
    redirect("/login");
  }

  redirect(getHomeRoute(data.user.role));
}
