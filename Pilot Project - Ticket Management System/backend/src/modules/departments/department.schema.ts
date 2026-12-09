import { z } from "zod";

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, "Department name must be at least 2 characters"),
  description: z.string().trim().optional(),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;