import type { NextFunction, Request, Response } from "express";
import { Router } from "express";
import { prisma } from "../../config/database.js";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  cancelAppointmentController,
  createAppointmentController,
  getAppointmentController,
  getBusinessAppointmentsController,
  reassignAppointmentEmployeeController,
  rescheduleAppointmentController,
  updateAppointmentStatusController,
} from "./appointment.controller.js";

const router = Router();

async function requireBusinessMember(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const businessId = Array.isArray(req.params.businessId)
    ? req.params.businessId[0]
    : req.params.businessId;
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

    return next();
  } catch (error) {
    console.error("Check business access error:", error);
    return res.status(500).json({
      status: "error",
      message: "Unable to verify business access",
    });
  }
}

router.use(requireAuth);
router.use("/:businessId/appointments", requireBusinessMember);

router.get("/:businessId/appointments", getBusinessAppointmentsController);
router.post("/:businessId/appointments", createAppointmentController);
router.get(
  "/:businessId/appointments/:appointmentId",
  getAppointmentController,
);
router.patch(
  "/:businessId/appointments/:appointmentId/status",
  updateAppointmentStatusController,
);
router.patch(
  "/:businessId/appointments/:appointmentId/employee",
  reassignAppointmentEmployeeController,
);
router.put(
  "/:businessId/appointments/:appointmentId/reschedule",
  rescheduleAppointmentController,
);
router.delete(
  "/:businessId/appointments/:appointmentId",
  cancelAppointmentController,
);

export default router;
