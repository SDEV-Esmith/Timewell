import { z } from "zod";

const dateTimeSchema = z
  .string()
  .refine(
    (value) =>
      !Number.isNaN(Date.parse(value)) && /(?:Z|[+-]\d{2}:\d{2})$/.test(value),
    "Date must be a valid ISO date with a timezone",
  );

export const createAppointmentSchema = z.object({
  serviceId: z.string().uuid(),
  employeeId: z.string().uuid().optional(),
  startAt: dateTimeSchema,
  customerName: z.string().trim().min(1).max(150),
  customerEmail: z.string().trim().email().max(255),
  customerPhone: z.string().trim().max(30).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const rescheduleAppointmentSchema = z.object({
  startAt: dateTimeSchema,
});
export const reassignAppointmentEmployeeSchema = z.object({
  employeeId: z.string().uuid(),
});
export const updateAppointmentStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "CHECKED_IN",
    "COMPLETED",
    "CANCELLED",
    "NO_SHOW",
  ]),
});
const businessDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);

    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Date must be a valid calendar date");

export const getBusinessAppointmentsSchema = z.object({
  date: businessDateSchema.optional(),
  employeeId: z.string().uuid().optional(),
  status: z
    .enum([
      "PENDING",
      "CONFIRMED",
      "CHECKED_IN",
      "COMPLETED",
      "CANCELLED",
      "NO_SHOW",
    ])
    .optional(),
});

export type GetBusinessAppointmentsInput = z.infer<
  typeof getBusinessAppointmentsSchema
>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;

export type RescheduleAppointmentInput = z.infer<
  typeof rescheduleAppointmentSchema
>;

export type UpdateAppointmentStatusInput = z.infer<
  typeof updateAppointmentStatusSchema
>;
