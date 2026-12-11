import { prisma } from "../../config/database.js";
import type {
  CreateEmployeeInput,
  UpdateEmployeeInput,
} from "./employee.validation.js";

// Create an employee and assign their selected services.
export async function createEmployee(
  businessId: string,
  input: CreateEmployeeInput,
) {
  return prisma.$transaction(async (tx) => {
    const serviceIds = [...new Set(input.serviceIds)];

    // Make sure every selected service belongs to this business.
    const matchingServices = await tx.service.findMany({
      where: {
        businessId,
        id: { in: serviceIds },
      },
      select: { id: true },
    });

    if (matchingServices.length !== serviceIds.length) {
      throw new Error(
        "One or more selected services do not belong to this business.",
      );
    }

    // Create the employee.
    const employee = await tx.employee.create({
      data: {
        businessId,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email || null,
        phone: input.phone || null,
        isBookable: input.isBookable,
        isActive: input.isActive,
      },
    });

    // Connect the employee to their selected services.
    if (serviceIds.length > 0) {
      await tx.employeeService.createMany({
        data: serviceIds.map((serviceId) => ({
          businessId,
          employeeId: employee.id,
          serviceId,
        })),
      });
    }

    // Return the employee with their assigned services.
    return tx.employee.findUnique({
      where: { id: employee.id },
      include: {
        services: {
          include: {
            service: {
              select: {
                id: true,
                name: true,
                durationMinutes: true,
                price: true,
              },
            },
          },
        },
      },
    });
  });
}

// Retrieve all employees belonging to a business.
export async function getBusinessEmployees(businessId: string) {
  return prisma.employee.findMany({
    where: { businessId },
    include: {
      services: {
        include: {
          service: {
            select: {
              id: true,
              name: true,
              durationMinutes: true,
              price: true,
            },
          },
        },
      },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}

// Update employee information and optionally replace service assignments.
export async function updateEmployee(
  businessId: string,
  employeeId: string,
  input: UpdateEmployeeInput,
) {
  return prisma.$transaction(async (tx) => {
    const { serviceIds, ...employeeData } = input;

    // Update only an employee belonging to this business.
    const result = await tx.employee.updateMany({
      where: {
        id: employeeId,
        businessId,
      },
      data: {
        ...employeeData,
        ...(employeeData.email !== undefined
          ? { email: employeeData.email || null }
          : {}),
        ...(employeeData.phone !== undefined
          ? { phone: employeeData.phone || null }
          : {}),
      },
    });

    if (result.count === 0) {
      return null;
    }

    // Only change service assignments when serviceIds was provided.
    if (serviceIds !== undefined) {
      const uniqueServiceIds = [...new Set(serviceIds)];

      const matchingServices = await tx.service.findMany({
        where: {
          businessId,
          id: { in: uniqueServiceIds },
        },
        select: { id: true },
      });

      if (matchingServices.length !== uniqueServiceIds.length) {
        throw new Error(
          "One or more selected services do not belong to this business.",
        );
      }

      // Remove the old assignments.
      await tx.employeeService.deleteMany({
        where: {
          businessId,
          employeeId,
        },
      });

      // Create the new assignments.
      if (uniqueServiceIds.length > 0) {
        await tx.employeeService.createMany({
          data: uniqueServiceIds.map((serviceId) => ({
            businessId,
            employeeId,
            serviceId,
          })),
        });
      }
    }

    // Return the updated employee and current service assignments.
    return tx.employee.findFirst({
      where: {
        id: employeeId,
        businessId,
      },
      include: {
        services: {
          include: {
            service: {
              select: {
                id: true,
                name: true,
                durationMinutes: true,
                price: true,
              },
            },
          },
        },
      },
    });
  });
}
