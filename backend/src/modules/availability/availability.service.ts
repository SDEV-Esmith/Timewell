import { prisma } from "../../config/database.js";
import type { UpdateAvailabilityInput } from "./availability.validation.js";

export async function getEmployeeAvailability(
  businessId: string,
  employeeId: string,
) {
  return prisma.employeeAvailability.findMany({
    where: {
      businessId,
      employeeId,
    },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}

export async function updateEmployeeAvailability(
  businessId: string,
  employeeId: string,
  input: UpdateAvailabilityInput,
) {
  return prisma.$transaction(async (tx) => {
    // Confirm the employee belongs to this business.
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
      return null;
    }

    // Remove the employee's previous weekly schedule.
    await tx.employeeAvailability.deleteMany({
      where: {
        businessId,
        employeeId,
      },
    });

    // Save the replacement schedule.
    if (input.availability.length > 0) {
      await tx.employeeAvailability.createMany({
        data: input.availability.map((interval) => ({
          businessId,
          employeeId,
          dayOfWeek: interval.dayOfWeek,
          startTime: interval.startTime,
          endTime: interval.endTime,
        })),
      });
    }

    return tx.employeeAvailability.findMany({
      where: {
        businessId,
        employeeId,
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });
  });
}
