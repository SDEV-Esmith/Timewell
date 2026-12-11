import { createHash } from "node:crypto";
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { createEmailVerificationToken } from "./auth.service.js";
import { sendEmailVerificationEmail } from "./email-verification-email.service.js";
const verificationSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/i),
});

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function completeEmailVerificationController(
  req: Request,
  res: Response,
) {
  const parsed = verificationSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "This verification link is invalid.",
    });
  }

  try {
    const verificationToken = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashToken(parsed.data.token) },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (
      !verificationToken ||
      verificationToken.usedAt ||
      verificationToken.expiresAt <= new Date()
    ) {
      return res.status(400).json({
        status: "error",
        message: "This verification link is invalid, expired, or already used.",
      });
    }

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.emailVerificationToken.updateMany({
        where: {
          id: verificationToken.id,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usedAt: new Date() },
      });

      if (claimed.count !== 1) {
        throw new Error("VERIFICATION_LINK_UNAVAILABLE");
      }

      await tx.user.update({
        where: { id: verificationToken.userId },
        data: { emailVerifiedAt: new Date() },
      });

      await tx.emailVerificationToken.deleteMany({
        where: {
          userId: verificationToken.userId,
          id: { not: verificationToken.id },
        },
      });
    });

    return res.json({
      status: "success",
      message: "Email verified. You can now log in.",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "VERIFICATION_LINK_UNAVAILABLE"
    ) {
      return res.status(400).json({
        status: "error",
        message: "This verification link is invalid, expired, or already used.",
      });
    }

    console.error("Email verification failed:", error);
    return res.status(500).json({
      status: "error",
      message: "Unable to verify this email.",
    });
  }
}
export async function resendEmailVerificationController(
  req: Request,
  res: Response,
) {
  const parsed = z
    .object({ email: z.string().trim().email().toLowerCase() })
    .safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Enter a valid email address.",
    });
  }

  const genericMessage =
    "If that account needs verification, we’ll send a verification email.";

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true, emailVerifiedAt: true },
    });

    if (user && !user.emailVerifiedAt) {
      const recentToken = await prisma.emailVerificationToken.findFirst({
        where: {
          userId: user.id,
          createdAt: { gt: new Date(Date.now() - 60 * 1000) },
        },
        select: { id: true },
      });

      if (!recentToken) {
        const token = await createEmailVerificationToken(user.id);
        await sendEmailVerificationEmail(user.email, token);
      }
    }

    return res.json({ status: "success", message: genericMessage });
  } catch (error) {
    console.error("Verification email resend failed:", error);
    return res.json({ status: "success", message: genericMessage });
  }
}
