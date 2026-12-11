import { z } from "zod";

const availabilityIntervalSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Start time must use HH:mm format"),
  endTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "End time must use HH:mm format"),
});

export const updateAvailabilitySchema = z
  .object({
    availability: z.array(availabilityIntervalSchema),
  })
  .superRefine((data, context) => {
    const intervalsByDay = new Map<
      number,
      { startTime: string; endTime: string }[]
    >();

    data.availability.forEach((interval, index) => {
      if (interval.startTime >= interval.endTime) {
        context.addIssue({
          code: "custom",
          message: "End time must be later than start time",
          path: ["availability", index, "endTime"],
        });
      }

      const existing = intervalsByDay.get(interval.dayOfWeek) ?? [];
      existing.push(interval);
      intervalsByDay.set(interval.dayOfWeek, existing);
    });

    intervalsByDay.forEach((intervals, dayOfWeek) => {
      const sorted = [...intervals].sort((a, b) =>
        a.startTime.localeCompare(b.startTime),
      );

      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].startTime < sorted[i - 1].endTime) {
          context.addIssue({
            code: "custom",
            message: `Working hours overlap on day ${dayOfWeek}`,
            path: ["availability"],
          });

          break;
        }
      }
    });
  });

export type UpdateAvailabilityInput = z.infer<typeof updateAvailabilitySchema>;
