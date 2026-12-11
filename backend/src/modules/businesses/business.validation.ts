import { z } from "zod";

export const createBusinessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters")
    .max(100, "Business name cannot exceed 100 characters"),
});

export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;
export const updateBookingSettingsSchema = z.object({
  allowCustomerToChooseEmployee: z.boolean(),
});

export type UpdateBookingSettingsInput = z.infer<
  typeof updateBookingSettingsSchema
>;
