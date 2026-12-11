import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import argon2 from "argon2";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { sendPasswordResetEmail } from "./password-reset-email.service.js";

const requestSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

const resetSchema = z
  .object({
    token: z.string().regex(/^[a-f0-9]{64}$/i),
    password: z
      .string()
      .min(12, "Password must be at least 12 characters")
      .max(128, "Password cannot exceed 128 characters"),
    confirmPassword: z.string().min(1, "Please repeat your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function requestPasswordResetController(
  req: Request,
  res: Response,
) {
  const parsed = requestSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Enter a valid email address.",
    });
  }

  const genericMessage =
    "If an account exists for that email, password reset instructions will be sent.";

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true, isActive: true },
    });

    if (user?.isActive) {
      const token = randomBytes(32).toString("hex");
      const tokenHash = hashToken(token);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      const resetToken = await prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.deleteMany({
          where: { userId: user.id, usedAt: null },
        });

        return tx.passwordResetToken.create({
          data: { userId: user.id, tokenHash, expiresAt },
        });
      });

      try {
        await sendPasswordResetEmail(user.email, token);
      } catch (error) {
        console.error("Password reset email could not be sent:", error);
        await prisma.passwordResetToken.delete({
          where: { id: resetToken.id },
        });
      }
    }

    return res.json({ status: "success", message: genericMessage });
  } catch (error) {
    console.error("Password reset request failed:", error);
    return res.json({ status: "success", message: genericMessage });
  }
}

export async function resetPasswordController(req: Request, res: Response) {
  const parsed = resetSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid password reset information.",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(parsed.data.token) },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (
      !resetToken ||
      resetToken.usedAt ||
      resetToken.expiresAt <= new Date()
    ) {
      return res.status(400).json({
        status: "error",
        message: "This reset link is invalid, expired, or already used.",
      });
    }

    const passwordHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
    });

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: resetToken.id,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usedAt: new Date() },
      });

      if (claimed.count !== 1) {
        throw new Error("RESET_LINK_UNAVAILABLE");
      }

      await tx.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
      });

      await tx.passwordResetToken.deleteMany({
        where: {
          userId: resetToken.userId,
          id: { not: resetToken.id },
        },
      });

      await tx.$executeRaw`
        DELETE FROM "user_sessions"
        WHERE sess ->> 'userId' = ${resetToken.userId}
      `;
    });

    return res.json({
      status: "success",
      message: "Password updated. Please log in with your new password.",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "RESET_LINK_UNAVAILABLE") {
      return res.status(400).json({
        status: "error",
        message: "This reset link is invalid, expired, or already used.",
      });
    }

    console.error("Password reset failed:", error);
    return res.status(500).json({
      status: "error",
      message: "Unable to reset password.",
    });
  }
}
