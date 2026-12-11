import { Router } from "express";
import { requireAuth } from "./auth.middleware.js";
import {
  register,
  signup,
  login,
  getCurrentUser,
  logout,
  deleteAccountController,
} from "./auth.controller.js";
import {
  requestPasswordResetController,
  resetPasswordController,
} from "./password.reset.controller.js";
import {
  completeEmailVerificationController,
  resendEmailVerificationController,
} from "./email-verification.controller.js";

const router = Router();

router.post("/register", register);
router.post("/signup", signup);
router.post("/login", login);
router.post("/password-reset/request", requestPasswordResetController);
router.post("/password-reset/complete", resetPasswordController);
router.post(
  "/email-verification/complete",
  completeEmailVerificationController,
);
router.post("/logout", requireAuth, logout);
router.post("/email-verification/resend", resendEmailVerificationController);
router.delete("/account", requireAuth, deleteAccountController);
router.get("/me", requireAuth, getCurrentUser);

export default router;
