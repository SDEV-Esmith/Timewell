import type { Request, Response } from "express";
import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";
import { updateAvailabilitySchema } from "./availability.validation.js";
import {
  getEmployeeAvailability,
  updateEmployeeAvailability,
} from "./availability.service.js";
function getRouteParam(value: string | string[] | undefined): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }

  return value;
}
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

function canManageAvailability(role: string) {
  return role === "OWNER" || role === "MANAGER";
}

export async function getEmployeeAvailabilityController(
  req: Request,
  res: Response,
) {
  try {
    const userId = req.session.userId;
    const businessId = getRouteParam(req.params.businessId);
    const employeeId = getRouteParam(req.params.employeeId);

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    if (!businessId || !employeeId) {
      return res.status(400).json({
        status: "error",
        message: "Business ID and employee ID are required",
      });
    }

    const membership = await getMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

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
      return res.status(404).json({
        status: "error",
        message: "Employee not found",
      });
    }

    const availability = await getEmployeeAvailability(businessId, employeeId);

    return res.status(200).json({
      status: "success",
      data: availability,
    });
  } catch (error) {
    console.error("Get employee availability error:", error);

    return res.status(500).json({
      status: "error",
      message: "Failed to retrieve employee availability",
    });
  }
}

export async function updateEmployeeAvailabilityController(
  req: Request,
  res: Response,
) {
  try {
    const userId = req.session.userId;
    const businessId = getRouteParam(req.params.businessId);
    const employeeId = getRouteParam(req.params.employeeId);

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    if (!businessId || !employeeId) {
      return res.status(400).json({
        status: "error",
        message: "Business ID and employee ID are required",
      });
    }

    const membership = await getMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    if (!canManageAvailability(membership.role)) {
      return res.status(403).json({
        status: "error",
        message: "You do not have permission to manage availability",
      });
    }

    const validation = updateAvailabilitySchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        status: "error",
        message: "Invalid availability data",
        errors: validation.error.issues,
      });
    }

    const availability = await updateEmployeeAvailability(
      businessId,
      employeeId,
      validation.data,
    );

    if (availability === null) {
      return res.status(404).json({
        status: "error",
        message: "Employee not found",
      });
    }

    return res.status(200).json({
      status: "success",
      message: "Employee availability updated successfully",
      data: availability,
    });
  } catch (error) {
    console.error("Update employee availability error:", error);

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return res.status(400).json({
        status: "error",
        message: "Unable to update employee availability",
      });
    }

    return res.status(500).json({
      status: "error",
      message: "Failed to update employee availability",
    });
  }
}
