"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@/types";

const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:5000/api";

export interface AuthActionResult {
  success: boolean;
  user?: User;
  error?: string;
}

// Helper: Express se mila JWT Next.js domain par HttpOnly cookie me save karta hai
async function setAuthCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set("token", token, {
    httpOnly: true, // Client JS (document.cookie) isko access nahi kar sakta (XSS safe)
    sameSite: "lax", // CSRF protection ke saath local cross-port navigation allow karta hai
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  });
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

    await setAuthCookie(data.token);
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
      // Zod validation errors aayein toh pehla field error dikhao
      const firstFieldError = data.errors
        ? Object.values(data.errors as Record<string, string[]>).flat()[0]
        : undefined;
      return { success: false, error: firstFieldError ?? data.message ?? "Registration failed" };
    }

    await setAuthCookie(data.token);
    return { success: true, user: data.user };
  } catch {
    return { success: false, error: "Unable to connect to server" };
  }
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete("token");
  redirect("/login");
}

