import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  getEmployeeAvailabilityController,
  updateEmployeeAvailabilityController,
} from "./availability.controller.js";

const router = Router();

router.use(requireAuth);

router.get(
  "/:businessId/employees/:employeeId/availability",
  getEmployeeAvailabilityController,
);

router.put(
  "/:businessId/employees/:employeeId/availability",
  updateEmployeeAvailabilityController,
);

export default router;
