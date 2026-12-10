import { serverFetch } from "@/lib/server-api";
import type { Department } from "@/types";

interface DepartmentsResponse {
  success: boolean;
  departments?: Department[];
}

// Departments sabhi users ke liye common hain, isliye Next.js Data Cache (5 min + tag) use kar sakte hain
export async function getDepartments(): Promise<Department[]> {
  const { ok, data } = await serverFetch<DepartmentsResponse>("/departments", {
    next: { tags: ["departments"], revalidate: 300 },
  });

  if (!ok || !data.departments) {
    return [];
  }
  return data.departments;
}