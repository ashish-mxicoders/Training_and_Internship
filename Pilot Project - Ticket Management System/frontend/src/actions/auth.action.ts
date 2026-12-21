"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL, serverFetch } from "@/lib/server-api";
import type { User } from "@/types";

export interface AuthActionResult {
  success: boolean;
  user?: User;
  error?: string;
}

// Helper: Express se mile Access (15m) aur Refresh (7d) tokens Next.js cookies me save karta hai
async function setAuthCookies(token: string, refreshToken?: string) {
  const cookieStore = await cookies();
  const baseOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };

  cookieStore.set("token", token, {
    ...baseOptions,
    maxAge: 15 * 60, // 15 minutes
  });

  if (refreshToken) {
    cookieStore.set("refreshToken", refreshToken, {
      ...baseOptions,
      maxAge: 7 * 24 * 60 * 60, // 7 days
    });
  }
}

export async function loginAction(email: string, password: string): Promise<AuthActionResult> {
  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.message ?? "Login failed" };
    }

    await setAuthCookies(data.token, data.refreshToken);
    return { success: true, user: data.user };
  } catch {
    return { success: false, error: "Unable to connect to server" };
  }
}

export async function registerAction(
  name: string,
  email: string,
  password: string
): Promise<AuthActionResult> {
  try {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
      cache: "no-store",
    });

    const data = await res.json();
    if (!res.ok) {
      const firstFieldError = data.errors
        ? Object.values(data.errors as Record<string, string[]>).flat()[0]
        : undefined;
      return { success: false, error: firstFieldError ?? data.message ?? "Registration failed" };
    }

    await setAuthCookies(data.token, data.refreshToken);
    return { success: true, user: data.user };
  } catch {
    return { success: false, error: "Unable to connect to server" };
  }
}

export async function logoutAction() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refreshToken")?.value;

  if (refreshToken) {
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    }).catch(() => {});
  }

  cookieStore.delete("token");
  cookieStore.delete("refreshToken");
  redirect("/login");
}

export async function updateProfileAction(name: string): Promise<AuthActionResult> {
  const { ok, data } = await serverFetch<{
    success: boolean;
    user?: User;
    message?: string;
  }>("/auth/profile", {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });

  if (!ok || !data.user) {
    return { success: false, error: data.message ?? "Failed to update profile" };
  }

  revalidatePath("/settings");
  revalidatePath("/tickets");
  return { success: true, user: data.user };
}

export async function updatePasswordAction(input: {
  currentPassword?: string;
  newPassword: string;
}): Promise<AuthActionResult> {
  const { ok, data } = await serverFetch<{
    success: boolean;
    user?: User;
    message?: string;
  }>("/auth/password", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!ok || !data.user) {
    return { success: false, error: data.message ?? "Failed to update password" };
  }

  revalidatePath("/settings");
  return { success: true, user: data.user };
}
