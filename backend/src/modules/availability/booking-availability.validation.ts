import { z } from "zod";

export const getAvailableSlotsSchema = z.object({
  serviceId: z.string().uuid(),
  employeeId: z.string().uuid().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format"),
});

export type GetAvailableSlotsInput = z.infer<typeof getAvailableSlotsSchema>;
