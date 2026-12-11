import type { Request, Response } from "express";
import { ZodError } from "zod";
import {
  createBusinessSchema,
  updateBookingSettingsSchema,
} from "./business.validation.js";
import {
  createBusiness,
  getUserBusinesses,
  updateBusinessBookingSettings,
} from "./business.service.js";
import { prisma } from "../../config/database.js";
export async function createBusinessController(req: Request, res: Response) {
  try {
    const input = createBusinessSchema.parse(req.body);
    const userId = req.session.userId;

    if (!userId) {
      res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
      return;
    }

    const business = await createBusiness(input, userId);

    res.status(201).json({
      status: "success",
      business,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        status: "error",
        message: "Validation failed",
        errors: error.issues,
      });
      return;
    }

    console.error("Business creation failed:", error);

    res.status(500).json({
      status: "error",
      message: "Failed to create business",
    });
  }
}
export async function getUserBusinessesController(req: Request, res: Response) {
  try {
    const userId = req.session.userId;

    if (!userId) {
      res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
      return;
    }

    const businesses = await getUserBusinesses(userId);

    res.status(200).json({
      status: "success",
      businesses,
    });
  } catch (error) {
    console.error("Fetching businesses failed:", error);

    res.status(500).json({
      status: "error",
      message: "Failed to retrieve businesses",
    });
  }
}
export async function updateBookingSettingsController(
  req: Request,
  res: Response,
) {
  const businessIdParam = req.params.businessId;
  const businessId = Array.isArray(businessIdParam)
    ? businessIdParam[0]
    : businessIdParam;
  const userId = req.session.userId;

  if (!businessId) {
    return res.status(400).json({
      status: "error",
      message: "Business ID is required",
    });
  }

  if (!userId) {
    return res.status(401).json({
      status: "error",
      message: "Authentication required",
    });
  }

  const parsed = updateBookingSettingsSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid booking settings",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const membership = await prisma.businessMembership.findUnique({
      where: {
        businessId_userId: { businessId, userId },
      },
      select: { role: true },
    });

    if (membership?.role !== "OWNER") {
      return res.status(403).json({
        status: "error",
        message: "Only the business owner can change this setting",
      });
    }

    const business = await updateBusinessBookingSettings(
      businessId,
      parsed.data,
    );

    return res.json({ status: "success", business });
  } catch {
    return res.status(500).json({
      status: "error",
      message: "Unable to update booking settings",
    });
  }
}
