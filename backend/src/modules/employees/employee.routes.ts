import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  acceptEmployeeInvitationController,
  inviteEmployeeController,
} from "./employee-invitation.controller.js";
import {
  createEmployeeController,
  getBusinessEmployeesController,
  updateEmployeeController,
} from "./employee.controller.js";

const router = Router();

router.use(requireAuth);

router.post("/employee-invitations/accept", acceptEmployeeInvitationController);

router.get("/:businessId/employees", getBusinessEmployeesController);
router.post("/:businessId/employees", createEmployeeController);
router.put("/:businessId/employees/:employeeId", updateEmployeeController);
router.post(
  "/:businessId/employees/:employeeId/invitation",
  inviteEmployeeController,
);

export default router;
