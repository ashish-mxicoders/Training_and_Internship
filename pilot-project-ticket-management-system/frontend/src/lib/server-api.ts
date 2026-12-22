import { cookies } from "next/headers";

export const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:5000/api";

interface ServerFetchOptions extends RequestInit {
  skipAuth?: boolean;
}

// Generic <T>: caller ko exact response data type milta hai (bina `any` ke)
export async function serverFetch<T>(
  path: string,
  options: ServerFetchOptions = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const { skipAuth = false, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);

  if (!reqHeaders.has("Content-Type") && rest.body) {
    reqHeaders.set("Content-Type", "application/json");
  }

  // Next.js HttpOnly cookie se JWT utha kar Express Authorization header me bhejta hai
  if (!skipAuth) {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (token) {
      reqHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: reqHeaders,
    // Agar caller `next: { tags: [...] }` na de, toh default fresh (`no-store`) rakho
    cache: rest.cache ?? (rest.next ? undefined : "no-store"),
  });

  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}
