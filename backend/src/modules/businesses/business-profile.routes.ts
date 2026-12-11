import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  getBusinessProfileController,
  updateBusinessProfileController,
} from "./business-profile.controller.js";
import {
  createBusinessController,
  getUserBusinessesController,
  updateBookingSettingsController,
} from "./business.controller.js";

const router = Router();

router.post("/", requireAuth, createBusinessController);
router.get("/", requireAuth, getUserBusinessesController);

router.get("/:businessId/profile", requireAuth, getBusinessProfileController);
router.patch(
  "/:businessId/profile",
  requireAuth,
  updateBusinessProfileController,
);

router.patch(
  "/:businessId/booking-settings",
  requireAuth,
  updateBookingSettingsController,
);

export default router;
