import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { getAvailableSlotsController } from "./booking-availability.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/:businessId/availability", getAvailableSlotsController);

export default router;
