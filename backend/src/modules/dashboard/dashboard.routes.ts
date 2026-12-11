import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { getDashboardSummaryController } from "./dashboard.controller.js";

const router = Router();

router.use(requireAuth);
router.get("/:businessId/dashboard/summary", getDashboardSummaryController);

export default router;
