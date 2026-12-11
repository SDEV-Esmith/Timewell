import type { Request, Response } from "express";
import { DateTime } from "luxon";
import { z } from "zod";
import { prisma } from "../../config/database.js";

const businessProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters")
    .max(100, "Business name cannot exceed 100 characters"),
  email: z
    .string()
    .trim()
    .max(255)
    .refine(
      (value) => !value || z.string().email().safeParse(value).success,
      "Enter a valid business email",
    )
    .transform((value) => value || null),
  phone: z
    .string()
    .trim()
    .max(30)
    .transform((value) => value || null),
  description: z
    .string()
    .trim()
    .max(2000)
    .transform((value) => value || null),
  timezone: z
    .string()
    .trim()
    .min(1, "Select a timezone")
    .max(100)
    .refine(
      (value) => DateTime.now().setZone(value).isValid,
      "Enter a valid timezone",
    ),
});

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function getOwnerBusinessId(req: Request, res: Response) {
  const businessId = getParam(req.params.businessId);
  const userId = req.session.userId;

  if (!businessId) {
    res.status(400).json({
      status: "error",
      message: "Business ID is required",
    });
    return null;
  }

  if (!userId) {
    res.status(401).json({
      status: "error",
      message: "Authentication required",
    });
    return null;
  }

  const membership = await prisma.businessMembership.findUnique({
    where: {
      businessId_userId: { businessId, userId },
    },
    select: { role: true },
  });

  if (membership?.role !== "OWNER") {
    res.status(403).json({
      status: "error",
      message: "Only the business owner can manage its profile",
    });
    return null;
  }

  return businessId;
}

export async function getBusinessProfileController(
  req: Request,
  res: Response,
) {
  try {
    const businessId = await getOwnerBusinessId(req, res);
    if (!businessId) return;

    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: {
        id: true,
        name: true,
        slug: true,
        email: true,
        phone: true,
        description: true,
        logoUrl: true,
        timezone: true,
      },
    });

    if (!business) {
      return res.status(404).json({
        status: "error",
        message: "Business not found",
      });
    }

    return res.json({ status: "success", business });
  } catch {
    return res.status(500).json({
      status: "error",
      message: "Unable to load business profile",
    });
  }
}

export async function updateBusinessProfileController(
  req: Request,
  res: Response,
) {
  const parsed = businessProfileSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid business profile",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const businessId = await getOwnerBusinessId(req, res);
    if (!businessId) return;

    const business = await prisma.business.update({
      where: { id: businessId },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        slug: true,
        email: true,
        phone: true,
        description: true,
        logoUrl: true,
        timezone: true,
      },
    });

    return res.json({ status: "success", business });
  } catch {
    return res.status(500).json({
      status: "error",
      message: "Unable to update business profile",
    });
  }
}
