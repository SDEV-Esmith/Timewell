import { z } from "zod";

export const createEmployeeSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required")
    .max(100, "First name cannot exceed 100 characters"),

  lastName: z
    .string()
    .trim()
    .min(1, "Last name is required")
    .max(100, "Last name cannot exceed 100 characters"),

  email: z
    .string()
    .trim()
    .email("Please provide a valid email address")
    .max(255)
    .optional()
    .or(z.literal("")),

  phone: z
    .string()
    .trim()
    .max(30, "Phone number cannot exceed 30 characters")
    .optional()
    .or(z.literal("")),

  isBookable: z.boolean().default(true),

  isActive: z.boolean().default(true),

  serviceIds: z.array(z.string().uuid("Invalid service ID")).default([]),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = createEmployeeSchema
  .omit({ serviceIds: true })
  .partial()
  .extend({
    serviceIds: z.array(z.string().uuid("Invalid service ID")).optional(),
  });

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
