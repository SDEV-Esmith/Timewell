import { z } from "zod";

const exceptionSchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format"),
    type: z.enum(["CLOSED", "CUSTOM_HOURS"]),
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Start time must use HH:mm format")
      .optional(),
    endTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "End time must use HH:mm format")
      .optional(),
    reason: z.string().max(255).optional(),
  })
  .superRefine((data, context) => {
    if (data.type === "CUSTOM_HOURS") {
      if (!data.startTime || !data.endTime) {
        context.addIssue({
          code: "custom",
          message: "Custom hours require a start and end time",
          path: ["startTime"],
        });
      } else if (data.startTime >= data.endTime) {
        context.addIssue({
          code: "custom",
          message: "End time must be later than start time",
          path: ["endTime"],
        });
      }
    }

    if (data.type === "CLOSED" && (data.startTime || data.endTime)) {
      context.addIssue({
        code: "custom",
        message: "Closed days cannot have working hours",
        path: ["startTime"],
      });
    }
  });

export const createAvailabilityExceptionSchema = z.object({
  exceptions: z.array(exceptionSchema),
});

export type CreateAvailabilityExceptionsInput = z.infer<
  typeof createAvailabilityExceptionSchema
>;
