import type { Request, Response } from "express";
import { prisma } from "../../config/database.js";
import { getAvailableSlotsSchema } from "./booking-availability.validation.js";
import { getAvailableSlots } from "./booking-availability.service.js";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function getAvailableSlotsController(req: Request, res: Response) {
  try {
    const businessId = getParam(req.params.businessId);
    const userId = req.session.userId;

    if (!businessId || !userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    // Verify that the user belongs to this business.
    const membership = await prisma.businessMembership.findUnique({
      where: {
        businessId_userId: {
          businessId,
          userId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    const validation = getAvailableSlotsSchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        status: "error",
        message: "Invalid availability request",
        errors: validation.error.flatten(),
      });
    }

    const slots = await getAvailableSlots(businessId, validation.data);

    return res.status(200).json({
      status: "success",
      data: slots,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";

    if (
      message.includes("not found") ||
      message.includes("not bookable") ||
      message.includes("cannot perform")
    ) {
      return res.status(404).json({
        status: "error",
        message,
      });
    }

    if (message.includes("Invalid") || message.includes("Could not")) {
      return res.status(400).json({
        status: "error",
        message,
      });
    }

    console.error("Get available slots error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve available appointment times",
    });
  }
}
