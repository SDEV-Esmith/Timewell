import { z } from "zod";

export const createServiceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Service name must be at least 2 characters")
    .max(100, "Service name cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .max(1000, "Description cannot exceed 1000 characters")
    .optional(),

  durationMinutes: z
    .number()
    .int()
    .min(1, "Duration must be at least 1 minute")
    .max(1440, "Duration cannot exceed 24 hours"),

  bufferBeforeMinutes: z.number().int().min(0).max(1440).default(0),

  bufferAfterMinutes: z.number().int().min(0).max(1440).default(0),

  price: z.number().finite().min(0, "Price cannot be negative"),

  isBookable: z.boolean().default(true),

  requiresEmployee: z.boolean().default(true),
});

export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export const updateServiceSchema = createServiceSchema.partial();
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
