import type { Request, Response } from "express";
import { prisma } from "../../config/database.js";

import { createAvailabilityExceptionSchema } from "./availability-exception.validation.js";

import {
  getEmployeeAvailabilityExceptions,
  createEmployeeAvailabilityExceptions,
  deleteEmployeeAvailabilityException,
} from "./availability-exception.service.js";
function getParam(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? value : null;
}
async function checkMembership(userId: string, businessId: string) {
  return prisma.businessMembership.findUnique({
    where: {
      businessId_userId: {
        businessId,
        userId,
      },
    },
  });
}

export async function getAvailabilityExceptionsController(
  req: Request,
  res: Response,
) {
  try {
    const businessId = getParam(req.params.businessId);
    const employeeId = getParam(req.params.employeeId);

    if (!businessId || !employeeId) {
      return res.status(400).json({
        status: "error",
        message: "Invalid route parameters",
      });
    }
    const userId = req.session.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    const membership = await checkMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    const exceptions = await getEmployeeAvailabilityExceptions(
      businessId,
      employeeId,
    );

    return res.status(200).json({
      status: "success",
      data: exceptions,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Employee not found") {
      return res.status(404).json({
        status: "error",
        message: error.message,
      });
    }

    console.error("Get availability exceptions error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve availability exceptions",
    });
  }
}

export async function createAvailabilityExceptionsController(
  req: Request,
  res: Response,
) {
  try {
    const businessId = getParam(req.params.businessId);
    const employeeId = getParam(req.params.employeeId);

    if (!businessId || !employeeId) {
      return res.status(400).json({
        status: "error",
        message: "Invalid route parameters",
      });
    }
    const userId = req.session.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    const membership = await checkMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    if (!["OWNER", "MANAGER"].includes(membership.role)) {
      return res.status(403).json({
        status: "error",
        message: "You do not have permission to manage availability",
      });
    }

    const validation = createAvailabilityExceptionSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        status: "error",
        message: "Invalid availability exceptions",
        errors: validation.error.issues,
      });
    }

    const result = await createEmployeeAvailabilityExceptions(
      businessId,
      employeeId,
      validation.data,
    );

    return res.status(201).json({
      status: "success",
      message: "Availability exceptions created",
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    if (
      message === "Employee not found" ||
      message.startsWith("Availability exceptions already exist")
    ) {
      return res.status(400).json({
        status: "error",
        message,
      });
    }

    console.error("Create availability exceptions error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to create availability exceptions",
    });
  }
}

export async function deleteAvailabilityExceptionController(
  req: Request,
  res: Response,
) {
  try {
    const businessId = getParam(req.params.businessId);
    const employeeId = getParam(req.params.employeeId);
    const exceptionId = getParam(req.params.exceptionId);

    if (!businessId || !employeeId || !exceptionId) {
      return res.status(400).json({
        status: "error",
        message: "Invalid route parameters",
      });
    }
    const userId = req.session.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    const membership = await checkMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    if (!["OWNER", "MANAGER"].includes(membership.role)) {
      return res.status(403).json({
        status: "error",
        message: "You do not have permission to manage availability",
      });
    }

    const result = await deleteEmployeeAvailabilityException(
      businessId,
      employeeId,
      exceptionId,
    );

    return res.status(200).json({
      status: "success",
      message: "Availability exception deleted",
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    if (message === "Availability exception not found") {
      return res.status(404).json({
        status: "error",
        message,
      });
    }

    console.error("Delete availability exception error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to delete availability exception",
    });
  }
}
