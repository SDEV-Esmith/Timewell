import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  createServiceController,
  getBusinessServicesController,
  updateServiceController,
} from "./service.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/:businessId/services", getBusinessServicesController);
router.post("/:businessId/services", createServiceController);
router.put("/:businessId/services/:serviceId", updateServiceController);
export default router;
