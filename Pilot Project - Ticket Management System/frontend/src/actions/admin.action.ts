"use server";

import { revalidatePath } from "next/cache";
import { serverFetch } from "@/lib/server-api";
import type { Department, Role, User } from "@/types";

export async function createDepartmentAction(input: {
  name: string;
  description?: string;
}) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    department?: Department;
    message?: string;
  }>("/departments", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!ok || !data.department) {
    return {
      success: false as const,
      error: data.message ?? "Failed to create department",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/tickets");
  return { success: true as const, department: data.department };
}

export async function updateDepartmentAction(
  id: string,
  input: { name?: string; description?: string | null }
) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    department?: Department;
    message?: string;
  }>(`/departments/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

  if (!ok || !data.department) {
    return {
      success: false as const,
      error: data.message ?? "Failed to update department",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/tickets");
  return { success: true as const, department: data.department };
}

export async function deleteDepartmentAction(id: string) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    message?: string;
  }>(`/departments/${id}`, { method: "DELETE" });

  if (!ok) {
    return {
      success: false as const,
      error: data.message ?? "Failed to delete department",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/tickets");
  return { success: true as const };
}

export async function updateUserAdminAction(
  userId: string,
  input: {
    role?: Role;
    isActive?: boolean;
    departmentId?: string | null;
  }
) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    user?: User;
    message?: string;
  }>(`/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

  if (!ok || !data.user) {
    return {
      success: false as const,
      error: data.message ?? "Failed to update user",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/tickets");
  return { success: true as const, user: data.user };
}
