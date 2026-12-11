import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { prisma } from "../../config/database.js";
import { sendEmployeeInvitationEmail } from "../notifications/employee-invitation-email.service.js";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function inviteEmployeeController(req: Request, res: Response) {
  try {
    const businessId = getParam(req.params.businessId);
    const employeeId = getParam(req.params.employeeId);
    const userId = req.session.userId;

    if (!userId) {
      return res.status(401).json({ message: "You must be logged in." });
    }

    if (!businessId || !employeeId) {
      return res.status(400).json({
        message: "Valid business and employee IDs are required.",
      });
    }

    const membership = await prisma.businessMembership.findUnique({
      where: { businessId_userId: { businessId, userId } },
      select: { role: true },
    });

    if (membership?.role !== "OWNER") {
      return res.status(403).json({
        message: "Only the business owner can invite employees.",
      });
    }

    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, businessId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        userId: true,
      },
    });

    if (!employee) {
      return res.status(404).json({ message: "Employee not found." });
    }

    if (!employee.email) {
      return res.status(400).json({
        message: "Add an email to this employee before sending an invitation.",
      });
    }

    if (employee.userId) {
      return res.status(409).json({
        message: "This employee is already linked to an account.",
      });
    }

    const email = employee.email.trim().toLowerCase();
    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: { name: true },
    });

    if (!business) {
      return res.status(404).json({ message: "Business not found." });
    }

    const invitation = await prisma.$transaction(async (tx) => {
      await tx.employeeInvitation.deleteMany({
        where: {
          businessId,
          employeeId,
          acceptedAt: null,
        },
      });

      return tx.employeeInvitation.create({
        data: {
          businessId,
          employeeId,
          email,
          tokenHash,
          expiresAt,
          invitedByUserId: userId,
        },
      });
    });

    try {
      await sendEmployeeInvitationEmail(
        email,
        `${employee.firstName} ${employee.lastName}`,
        business.name,
        token,
      );
    } catch {
      await prisma.employeeInvitation.delete({
        where: { id: invitation.id },
      });

      return res.status(502).json({
        message: "The invitation could not be emailed. Please try again.",
      });
    }

    return res.status(200).json({
      message: "Employee invitation sent.",
    });
  } catch (error) {
    console.error("Invite employee error:", error);
    return res.status(500).json({
      message: "Unable to send employee invitation.",
    });
  }
}

export async function acceptEmployeeInvitationController(
  req: Request,
  res: Response,
) {
  try {
    const userId = req.session.userId;
    const token =
      req.body && typeof req.body.token === "string"
        ? req.body.token.trim()
        : "";

    if (!userId) {
      return res.status(401).json({
        message: "Log in or create an account before accepting the invitation.",
      });
    }

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({ message: "Invalid invitation link." });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Account is unavailable." });
    }

    const invitation = await prisma.employeeInvitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        employee: {
          select: { email: true, userId: true },
        },
      },
    });

    if (
      !invitation ||
      invitation.acceptedAt ||
      invitation.expiresAt <= new Date()
    ) {
      return res.status(400).json({
        message: "This invitation is invalid, expired, or already used.",
      });
    }

    const email = user.email.trim().toLowerCase();

    if (
      email !== invitation.email.trim().toLowerCase() ||
      email !== invitation.employee.email?.trim().toLowerCase()
    ) {
      return res.status(403).json({
        message: "Log in with the email address that received the invitation.",
      });
    }

    if (invitation.employee.userId) {
      return res.status(409).json({
        message: "This employee is already linked to an account.",
      });
    }

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.employeeInvitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { acceptedAt: new Date() },
      });

      if (claimed.count !== 1) {
        throw new Error("INVITATION_UNAVAILABLE");
      }

      await tx.employee.update({
        where: {
          id: invitation.employeeId,
          businessId: invitation.businessId,
        },
        data: { userId },
      });

      await tx.businessMembership.upsert({
        where: {
          businessId_userId: {
            businessId: invitation.businessId,
            userId,
          },
        },
        create: {
          businessId: invitation.businessId,
          userId,
          role: "EMPLOYEE",
        },
        update: {},
      });
      await tx.user.update({
        where: { id: userId },
        data: { emailVerifiedAt: new Date() },
      });
    });

    return res.status(200).json({
      message:
        "Invitation accepted. You can now access the business dashboard.",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_UNAVAILABLE") {
      return res.status(400).json({
        message: "This invitation is invalid, expired, or already used.",
      });
    }

    console.error("Accept employee invitation error:", error);
    return res.status(500).json({
      message: "Unable to accept employee invitation.",
    });
  }
}
