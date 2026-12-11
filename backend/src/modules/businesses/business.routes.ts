import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  createBusinessController,
  getUserBusinessesController,
  updateBookingSettingsController,
} from "./business.controller.js";

const router = Router();

router.post("/", requireAuth, createBusinessController);
router.get("/", requireAuth, getUserBusinessesController);

router.patch(
  "/:businessId/booking-settings",
  requireAuth,
  updateBookingSettingsController,
);
export default router;
