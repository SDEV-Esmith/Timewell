import { Router } from "express";
import {
  cancelGuestAppointmentController,
  createPublicAppointmentController,
  getGuestAppointmentByTokenController,
  getPublicAvailableSlotsController,
  getPublicBookingInfoController,
  rescheduleGuestAppointmentController,
} from "./public-booking.controller.js";

const router = Router();

router.post("/appointments/manage", getGuestAppointmentByTokenController);
router.post("/appointments/manage/cancel", cancelGuestAppointmentController);

router.get("/businesses/:slug", getPublicBookingInfoController);
router.get("/businesses/:slug/availability", getPublicAvailableSlotsController);
router.post(
  "/businesses/:slug/appointments",
  createPublicAppointmentController,
);
router.post(
  "/appointments/manage/reschedule",
  rescheduleGuestAppointmentController,
);
export default router;
