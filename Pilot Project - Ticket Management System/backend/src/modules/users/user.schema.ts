import { z } from "zod";

export const userIdParamSchema = z.object({
  id: z.string().uuid("Invalid user ID"),
});

export const updateUserAdminSchema = z
  .object({
    role: z.enum(["USER", "AGENT", "SUPERVISOR", "ADMIN"]).optional(),
    isActive: z.boolean().optional(),
    departmentId: z.string().uuid("Invalid department ID").nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export type UpdateUserAdminInput = z.infer<typeof updateUserAdminSchema>;
