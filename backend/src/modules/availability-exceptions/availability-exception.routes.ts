import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  getAvailabilityExceptionsController,
  createAvailabilityExceptionsController,
  deleteAvailabilityExceptionController,
} from "./availability-exception.controller.js";

const router = Router();

router.use(requireAuth);

router.get(
  "/:businessId/employees/:employeeId/availability-exceptions",
  getAvailabilityExceptionsController,
);

router.post(
  "/:businessId/employees/:employeeId/availability-exceptions",
  createAvailabilityExceptionsController,
);

router.delete(
  "/:businessId/employees/:employeeId/availability-exceptions/:exceptionId",
  deleteAvailabilityExceptionController,
);

export default router;
