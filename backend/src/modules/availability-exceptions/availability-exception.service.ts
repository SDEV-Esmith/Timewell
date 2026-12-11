import { prisma } from "../../config/database.js";
import type { CreateAvailabilityExceptionsInput } from "./availability-exception.validation.js";

// Retrieve all date-specific exceptions for an employee.
export async function getEmployeeAvailabilityExceptions(
  businessId: string,
  employeeId: string,
) {
  const employee = await prisma.employee.findFirst({
    where: {
      id: employeeId,
      businessId,
    },
    select: {
      id: true,
    },
  });

  if (!employee) {
    throw new Error("Employee not found");
  }

  return prisma.employeeAvailabilityException.findMany({
    where: {
      businessId,
      employeeId,
    },
    orderBy: {
      date: "asc",
    },
  });
}

// Create one or more exceptions for an employee.
export async function createEmployeeAvailabilityExceptions(
  businessId: string,
  employeeId: string,
  input: CreateAvailabilityExceptionsInput,
) {
  return prisma.$transaction(async (tx) => {
    // Verify that the employee belongs to this business.
    const employee = await tx.employee.findFirst({
      where: {
        id: employeeId,
        businessId,
      },
      select: {
        id: true,
      },
    });

    if (!employee) {
      throw new Error("Employee not found");
    }

    // Group submitted intervals by date.
    const exceptionsByDate = new Map<
      string,
      CreateAvailabilityExceptionsInput["exceptions"]
    >();

    for (const exception of input.exceptions) {
      const existing = exceptionsByDate.get(exception.date) ?? [];
      existing.push(exception);
      exceptionsByDate.set(exception.date, existing);
    }

    // Validate each date before writing anything.
    for (const [date, exceptions] of exceptionsByDate) {
      const hasClosed = exceptions.some(
        (exception) => exception.type === "CLOSED",
      );

      const customHours = exceptions.filter(
        (exception) => exception.type === "CUSTOM_HOURS",
      );

      if (hasClosed && exceptions.length > 1) {
        throw new Error(
          `A closed day cannot contain other exceptions (${date})`,
        );
      }

      // Check that custom intervals do not overlap.
      const sorted = [...customHours].sort((a, b) =>
        (a.startTime ?? "").localeCompare(b.startTime ?? ""),
      );

      for (let i = 1; i < sorted.length; i++) {
        if ((sorted[i].startTime ?? "") < (sorted[i - 1].endTime ?? "")) {
          throw new Error(`Working hours overlap on ${date}`);
        }
      }

      // Do not silently overwrite exceptions already saved for this date.
      const existingExceptions =
        await tx.employeeAvailabilityException.findMany({
          where: {
            businessId,
            employeeId,
            date: new Date(`${date}T00:00:00.000Z`),
          },
          select: {
            id: true,
          },
        });

      if (existingExceptions.length > 0) {
        throw new Error(`Availability exceptions already exist for ${date}`);
      }
    }

    // Create all submitted exceptions in one transaction.
    const created = [];

    for (const exception of input.exceptions) {
      const record = await tx.employeeAvailabilityException.create({
        data: {
          businessId,
          employeeId,
          date: new Date(`${exception.date}T00:00:00.000Z`),
          type: exception.type,
          startTime: exception.startTime ?? null,
          endTime: exception.endTime ?? null,
          reason: exception.reason?.trim() || null,
        },
      });

      created.push(record);
    }

    return created;
  });
}

// Delete a specific exception.
export async function deleteEmployeeAvailabilityException(
  businessId: string,
  employeeId: string,
  exceptionId: string,
) {
  const result = await prisma.employeeAvailabilityException.deleteMany({
    where: {
      id: exceptionId,
      businessId,
      employeeId,
    },
  });

  if (result.count === 0) {
    throw new Error("Availability exception not found");
  }

  return { deleted: true };
}
