import { DateTime } from "luxon";
import type { Prisma } from "../../../generated/prisma/client.js";

interface ValidateWorkingHoursInput {
  businessId: string;
  employeeId: string;
  serviceId: string;
  startAt: Date;
  endAt: Date;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

function minutesFromMidnight(dateTime: DateTime) {
  return (
    dateTime.hour * 60 +
    dateTime.minute +
    dateTime.second / 60 +
    dateTime.millisecond / 60_000
  );
}

function timeStringToMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export async function validateEmployeeWorkingHours(
  tx: Prisma.TransactionClient,
  input: ValidateWorkingHoursInput,
) {
  const {
    businessId,
    employeeId,
    serviceId,
    startAt,
    endAt,
    bufferBeforeMinutes,
    bufferAfterMinutes,
  } = input;

  const [business, employee] = await Promise.all([
    tx.business.findUnique({
      where: { id: businessId },
      select: { timezone: true, status: true },
    }),

    tx.employee.findFirst({
      where: {
        id: employeeId,
        businessId,
        isActive: true,
        isBookable: true,
        services: {
          some: {
            businessId,
            serviceId,
          },
        },
      },
      select: { id: true },
    }),
  ]);

  if (!business || business.status !== "ACTIVE") {
    throw new Error("Business not found or unavailable");
  }

  if (!employee) {
    throw new Error("Employee cannot perform this service");
  }

  const timezone = business.timezone;

  const appointmentStart = DateTime.fromJSDate(startAt, {
    zone: timezone,
  });

  const appointmentEnd = DateTime.fromJSDate(endAt, {
    zone: timezone,
  });

  const occupiedStart = appointmentStart.minus({
    minutes: bufferBeforeMinutes,
  });

  const occupiedEnd = appointmentEnd.plus({
    minutes: bufferAfterMinutes,
  });
  if (appointmentStart.toMillis() <= DateTime.now().toMillis()) {
    throw new Error("Appointment must be scheduled in the future");
  }
  if (
    !appointmentStart.isValid ||
    !appointmentEnd.isValid ||
    !occupiedStart.isValid ||
    !occupiedEnd.isValid
  ) {
    throw new Error("Invalid appointment date or time");
  }

  const localDate = appointmentStart.toISODate();

  // This first version does not support appointments or buffers
  // that cross local calendar dates.
  if (
    !localDate ||
    appointmentEnd.toISODate() !== localDate ||
    occupiedStart.toISODate() !== localDate ||
    occupiedEnd.toISODate() !== localDate
  ) {
    throw new Error(
      "Appointment and its buffers must fit within the same business day",
    );
  }

  const databaseDate = new Date(`${localDate}T00:00:00.000Z`);
  const dayOfWeek = appointmentStart.weekday % 7;

  const [weeklyAvailability, exceptions] = await Promise.all([
    tx.employeeAvailability.findMany({
      where: {
        businessId,
        employeeId,
        dayOfWeek,
      },
      orderBy: { startTime: "asc" },
    }),

    tx.employeeAvailabilityException.findMany({
      where: {
        businessId,
        employeeId,
        date: databaseDate,
      },
      orderBy: { startTime: "asc" },
    }),
  ]);

  if (exceptions.some((exception) => exception.type === "CLOSED")) {
    throw new Error("Employee is unavailable on this date");
  }

  const customHours = exceptions.filter(
    (exception) => exception.type === "CUSTOM_HOURS",
  );

  const workingHours =
    customHours.length > 0 ? customHours : weeklyAvailability;

  const occupiedStartMinutes = minutesFromMidnight(occupiedStart);
  const occupiedEndMinutes = minutesFromMidnight(occupiedEnd);

  const fitsWorkingHours = workingHours.some((interval) => {
    if (!interval.startTime || !interval.endTime) {
      return false;
    }

    const intervalStart = timeStringToMinutes(interval.startTime);
    const intervalEnd = timeStringToMinutes(interval.endTime);

    return (
      occupiedStartMinutes >= intervalStart && occupiedEndMinutes <= intervalEnd
    );
  });

  if (!fitsWorkingHours) {
    throw new Error(
      "Appointment is outside the employee's available working hours",
    );
  }

  return true;
}
