import type { Request, Response } from "express";
import { prisma } from "../../config/database.js";
import {
  createEmployeeSchema,
  updateEmployeeSchema,
} from "./employee.validation.js";
import {
  createEmployee,
  getBusinessEmployees,
  updateEmployee,
} from "./employee.service.js";

// Get the business ID from the request.
function getBusinessId(req: Request): string | null {
  const businessId = req.params.businessId;

  return typeof businessId === "string" ? businessId : null;
}

// Get the employee ID from the request.
function getEmployeeId(req: Request): string | null {
  const employeeId = req.params.employeeId;

  return typeof employeeId === "string" ? employeeId : null;
}

// Check whether a user belongs to a business and retrieve their role.
async function getMembership(userId: string, businessId: string) {
  return prisma.businessMembership.findUnique({
    where: {
      businessId_userId: {
        businessId,
        userId,
      },
    },
    select: {
      role: true,
    },
  });
}

// Only owners and managers can manage employees.
function canManageEmployees(role: string) {
  return role === "OWNER" || role === "MANAGER";
}

// Convert Prisma Decimal prices into regular JavaScript numbers.
function formatEmployee(employee: any) {
  return {
    ...employee,
    services: employee.services.map((assignment: any) => ({
      ...assignment,
      service: {
        ...assignment.service,
        price: Number(assignment.service.price),
      },
    })),
  };
}

// CREATE EMPLOYEE
export async function createEmployeeController(req: Request, res: Response) {
  try {
    const userId = req.session.userId;
    const businessId = getBusinessId(req);

    if (!userId) {
      return res.status(401).json({
        message: "You must be logged in.",
      });
    }

    if (!businessId) {
      return res.status(400).json({
        message: "A valid business ID is required.",
      });
    }

    const membership = await getMembership(userId, businessId);

    if (!membership || !canManageEmployees(membership.role)) {
      return res.status(403).json({
        message: "You do not have permission to manage employees.",
      });
    }

    const validation = createEmployeeSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Invalid employee information.",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const employee = await createEmployee(businessId, validation.data);

    if (!employee) {
      throw new Error("Employee could not be created.");
    }

    return res.status(201).json({
      message: "Employee created successfully.",
      employee: formatEmployee(employee),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("selected services")) {
      return res.status(400).json({
        message: error.message,
      });
    }

    console.error("Create employee error:", error);

    return res.status(500).json({
      message: "Failed to create employee.",
    });
  }
}

// GET BUSINESS EMPLOYEES
export async function getBusinessEmployeesController(
  req: Request,
  res: Response,
) {
  try {
    const userId = req.session.userId;
    const businessId = getBusinessId(req);

    if (!userId) {
      return res.status(401).json({
        message: "You must be logged in.",
      });
    }

    if (!businessId) {
      return res.status(400).json({
        message: "A valid business ID is required.",
      });
    }

    const membership = await getMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        message: "You do not have access to this business.",
      });
    }

    const employees = await getBusinessEmployees(businessId);

    return res.status(200).json({
      employees: employees.map(formatEmployee),
    });
  } catch (error) {
    console.error("Get employees error:", error);

    return res.status(500).json({
      message: "Failed to retrieve employees.",
    });
  }
}

// UPDATE EMPLOYEE
export async function updateEmployeeController(req: Request, res: Response) {
  try {
    const userId = req.session.userId;
    const businessId = getBusinessId(req);
    const employeeId = getEmployeeId(req);

    if (!userId) {
      return res.status(401).json({
        message: "You must be logged in.",
      });
    }

    if (!businessId || !employeeId) {
      return res.status(400).json({
        message: "Valid business and employee IDs are required.",
      });
    }

    const membership = await getMembership(userId, businessId);

    if (!membership || !canManageEmployees(membership.role)) {
      return res.status(403).json({
        message: "You do not have permission to manage employees.",
      });
    }

    // Reject empty request bodies before validation.
    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body) ||
      Object.keys(req.body).length === 0
    ) {
      return res.status(400).json({
        message: "At least one field must be provided.",
      });
    }

    const validation = updateEmployeeSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Invalid employee information.",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    // Also reject requests containing only unknown fields.
    if (Object.keys(validation.data).length === 0) {
      return res.status(400).json({
        message: "At least one valid field must be provided.",
      });
    }

    const employee = await updateEmployee(
      businessId,
      employeeId,
      validation.data,
    );

    if (!employee) {
      return res.status(404).json({
        message: "Employee not found.",
      });
    }

    return res.status(200).json({
      message: "Employee updated successfully.",
      employee: formatEmployee(employee),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("selected services")) {
      return res.status(400).json({
        message: error.message,
      });
    }

    console.error("Update employee error:", error);

    return res.status(500).json({
      message: "Failed to update employee.",
    });
  }
}
