import { DateTime } from "luxon";
import { prisma } from "../../config/database.js";
import type { GetAvailableSlotsInput } from "./booking-availability.validation.js";

const SLOT_INTERVAL_MINUTES = 15;

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "CHECKED_IN"] as const;

function getLocalDateTime(date: string, time: string, timezone: string) {
  return DateTime.fromISO(`${date}T${time}`, {
    zone: timezone,
  });
}

export async function getAvailableSlots(
  businessId: string,
  input: GetAvailableSlotsInput,
) {
  const { serviceId, employeeId, date } = input;

  // Validate the requested calendar date.
  const requestedDate = DateTime.fromISO(date, {
    zone: "UTC",
  });

  if (!requestedDate.isValid || requestedDate.toISODate() !== date) {
    throw new Error("Invalid appointment date");
  }

  // Retrieve the business and its timezone.
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      timezone: true,
      status: true,
    },
  });

  if (!business || business.status !== "ACTIVE") {
    throw new Error("Business not found or unavailable");
  }

  const timezone = business.timezone;

  if (!DateTime.now().setZone(timezone).isValid) {
    throw new Error("Business has an invalid timezone");
  }

  // Retrieve the requested service.
  const service = await prisma.service.findFirst({
    where: {
      id: serviceId,
      businessId,
      isBookable: true,
    },
  });

  if (!service) {
    throw new Error("Service not found or not bookable");
  }

  // Find active employees assigned to this service.
  const employees = await prisma.employee.findMany({
    where: {
      businessId,
      isActive: true,
      isBookable: true,
      services: {
        some: {
          businessId,
          serviceId,
        },
      },
      ...(employeeId ? { id: employeeId } : {}),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  });
  if (employeeId && employees.length === 0) {
    throw new Error("Employee cannot perform this service");
  }

  if (employees.length === 0) {
    throw new Error("No bookable employees are assigned to this service");
  }

  // Sunday = 0, Monday = 1, ..., Saturday = 6.
  const dayOfWeek = requestedDate.weekday % 7;

  const databaseDate = new Date(`${date}T00:00:00.000Z`);

  // Retrieve all exceptions for this employee/date.
  const employeeIds = employees.map((employee) => employee.id);

  const [weeklyAvailability, exceptions] = await Promise.all([
    prisma.employeeAvailability.findMany({
      where: {
        businessId,
        employeeId: { in: employeeIds },
        dayOfWeek,
      },
      orderBy: {
        startTime: "asc",
      },
    }),

    prisma.employeeAvailabilityException.findMany({
      where: {
        businessId,
        employeeId: { in: employeeIds },
        date: databaseDate,
      },
      orderBy: {
        startTime: "asc",
      },
    }),
  ]);

  // Convert the requested local calendar day into UTC boundaries.
  const dayStart = DateTime.fromISO(date, {
    zone: timezone,
  }).startOf("day");

  const dayEnd = dayStart.plus({ days: 1 });

  if (!dayStart.isValid || !dayEnd.isValid) {
    throw new Error("Could not calculate the requested date");
  }

  // Fetch appointments around the requested day.
  // The extra two days account for appointments whose buffers
  // extend into the requested date.
  const appointmentQueryStart = dayStart.minus({ days: 2 }).toUTC();
  const appointmentQueryEnd = dayEnd.plus({ days: 2 }).toUTC();

  const appointments = await prisma.appointment.findMany({
    where: {
      businessId,
      employeeId: { in: employeeIds },
      status: { in: [...ACTIVE_STATUSES] },
      startAt: { lt: appointmentQueryEnd.toJSDate() },
      endAt: { gt: appointmentQueryStart.toJSDate() },
    },
    select: {
      id: true,
      employeeId: true,
      startAt: true,
      endAt: true,
      bufferBeforeMinutesSnapshot: true,
      bufferAfterMinutesSnapshot: true,
    },
  });
  const slots: {
    employeeId: string;
    employeeName: string;
    startAt: string;
    isAvailable: boolean;
    endAt: string;
  }[] = [];

  const now = DateTime.now().toUTC();

  for (const employee of employees) {
    const employeeExceptions = exceptions.filter(
      (exception) => exception.employeeId === employee.id,
    );

    const employeeWeeklyHours = weeklyAvailability.filter(
      (interval) => interval.employeeId === employee.id,
    );

    // A CLOSED exception overrides normal weekly availability.
    const isClosed = employeeExceptions.some(
      (exception) => exception.type === "CLOSED",
    );

    if (isClosed) {
      continue;
    }

    // CUSTOM_HOURS replaces the normal weekly schedule for that date.
    const customHours = employeeExceptions.filter(
      (exception) => exception.type === "CUSTOM_HOURS",
    );

    const workingHours =
      customHours.length > 0 ? customHours : employeeWeeklyHours;

    const employeeAppointments = appointments.filter(
      (appointment) => appointment.employeeId === employee.id,
    );

    for (const interval of workingHours) {
      const startTime = getLocalDateTime(date, interval.startTime!, timezone);

      const endTime = getLocalDateTime(date, interval.endTime!, timezone);

      if (
        !startTime.isValid ||
        !endTime.isValid ||
        endTime.toMillis() <= startTime.toMillis()
      ) {
        continue;
      }

      // Generate candidate appointment start times.
      // Generate candidate appointment start times.
      for (
        let candidate = startTime;
        candidate
          .plus({
            minutes: service.durationMinutes + service.bufferAfterMinutes,
          })
          .toMillis() <= endTime.toMillis();
        candidate = candidate.plus({
          minutes: SLOT_INTERVAL_MINUTES,
        })
      ) {
        const candidateEnd = candidate.plus({
          minutes: service.durationMinutes,
        });

        const occupiedStart = candidate.minus({
          minutes: service.bufferBeforeMinutes,
        });

        const occupiedEnd = candidateEnd.plus({
          minutes: service.bufferAfterMinutes,
        });

        // The entire occupied period must fit inside working hours.
        if (
          occupiedStart.toMillis() < startTime.toMillis() ||
          occupiedEnd.toMillis() > endTime.toMillis()
        ) {
          continue;
        }

        // Check both the appointment duration and buffers.
        const hasConflict = employeeAppointments.some((appointment) => {
          const existingOccupiedStart =
            appointment.startAt.getTime() -
            appointment.bufferBeforeMinutesSnapshot * 60_000;

          const existingOccupiedEnd =
            appointment.endAt.getTime() +
            appointment.bufferAfterMinutesSnapshot * 60_000;

          return (
            occupiedStart.toUTC().toMillis() < existingOccupiedEnd &&
            occupiedEnd.toUTC().toMillis() > existingOccupiedStart
          );
        });

        slots.push({
          employeeId: employee.id,
          employeeName: `${employee.firstName} ${employee.lastName}`,
          startAt: candidate.toUTC().toISO()!,
          endAt: candidateEnd.toUTC().toISO()!,
          isAvailable:
            candidate.toUTC().toMillis() > now.toMillis() && !hasConflict,
        });
      }
    }
  }

  return slots.sort(
    (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
  );
}
