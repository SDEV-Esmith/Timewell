import type { Request, Response } from "express";
import { prisma } from "../../config/database.js";
import { getDashboardSummary } from "./dashboard.service.js";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function getDashboardSummaryController(
  req: Request,
  res: Response,
) {
  const businessId = getParam(req.params.businessId);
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

  try {
    const membership = await prisma.businessMembership.findUnique({
      where: {
        businessId_userId: { businessId, userId },
      },
      select: { id: true },
    });

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    const data = await getDashboardSummary(businessId);
    return res.json({ status: "success", data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to load dashboard";

    if (message === "Business not found") {
      return res.status(404).json({ status: "error", message });
    }

    console.error("Dashboard summary error:", error);
    return res.status(500).json({
      status: "error",
      message: "Unable to load dashboard summary",
    });
  }
}
