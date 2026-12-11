import type { Request, Response } from "express";
import { ZodError } from "zod";
import { registerSchema } from "./auth.validation.js";
import { registerUser } from "./auth.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { loginSchema } from "./auth.validation.js";
import { loginUser } from "./auth.service.js";
import { prisma } from "../../config/database.js";
import { signupSchema } from "./auth.validation.js";
import { registerOwnerWithBusiness } from "./auth.service.js";
import { createEmailVerificationToken } from "./auth.service.js";
import { sendEmailVerificationEmail } from "./email-verification-email.service.js";
export async function register(req: Request, res: Response) {
  try {
    const input = registerSchema.parse(req.body);

    const user = await registerUser(input);

    return res.status(201).json({
      status: "success",
      message: "Account created successfully",
      user,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        status: "error",
        message: "Invalid registration information",
        errors: error.issues,
      });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        status: "error",
        message: "An account with this email already exists",
      });
    }

    console.error("Registration failed:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to create account",
    });
  }
}
export async function signup(req: Request, res: Response) {
  try {
    const input = signupSchema.parse(req.body);
    const { user, business } = await registerOwnerWithBusiness(input);

    const token = await createEmailVerificationToken(user.id);
    await sendEmailVerificationEmail(user.email, token);

    return res.status(201).json({
      status: "success",
      message: "Account created. Check your email to verify it.",
      email: user.email,
      business,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        status: "error",
        message: "Invalid signup information",
        errors: error.issues,
      });
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        status: "error",
        message: "An account with this email already exists",
      });
    }

    console.error("Signup failed:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to create account and send verification email",
    });
  }
}
export async function login(req: Request, res: Response) {
  try {
    const input = loginSchema.parse(req.body);

    const user = await loginUser(input);

    if (!user) {
      return res.status(401).json({
        status: "error",
        message: "Invalid email or password",
      });
    }
    if (user.emailVerificationRequired) {
      return res.status(403).json({
        status: "error",
        message:
          "Verify your email before logging in. You can request another link below.",
      });
    }
    // Generate a new session ID after successful authentication.
    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    // Associate the authenticated user with the session.
    req.session.userId = user.id;

    // Save the session to PostgreSQL.
    await new Promise<void>((resolve, reject) => {
      req.session.save((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
    return res.status(200).json({
      status: "success",
      message: "Login successful",
      user,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        status: "error",
        message: "Invalid login information",
        errors: error.issues,
      });
    }

    console.error("Login failed:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to log in",
    });
  }
}
export async function getCurrentUser(req: Request, res: Response) {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: req.session.userId,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        status: "error",
        message: "User account not found",
      });
    }

    return res.status(200).json({
      status: "success",
      user,
    });
  } catch (error) {
    console.error("Failed to retrieve current user:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve user",
    });
  }
}

export async function logout(req: Request, res: Response) {
  try {
    await new Promise<void>((resolve, reject) => {
      req.session.destroy((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    res.clearCookie("connect.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return res.status(200).json({
      status: "success",
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout failed:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to log out",
    });
  }
}

export async function deleteAccountController(req: Request, res: Response) {
  const userId = req.session.userId;

  if (!userId) {
    return res.status(401).json({
      status: "error",
      message: "Authentication required",
    });
  }

  if (req.body?.confirmation !== "DELETE ACCOUNT") {
    return res.status(400).json({
      status: "error",
      message: "Type DELETE ACCOUNT exactly to confirm account deletion",
    });
  }

  try {
    await prisma.$transaction(async (tx) => {
      const ownedBusinesses = await tx.business.findMany({
        where: {
          memberships: {
            some: {
              userId,
              role: "OWNER",
            },
          },
        },
        select: { id: true },
      });

      if (ownedBusinesses.length > 0) {
        await tx.business.deleteMany({
          where: {
            id: { in: ownedBusinesses.map((business) => business.id) },
          },
        });
      }

      // Revoke every login session for this account, including other devices.
      await tx.$executeRaw`
        DELETE FROM "user_sessions"
        WHERE sess ->> 'userId' = ${userId}
      `;

      await tx.user.delete({ where: { id: userId } });
    });

    res.clearCookie("connect.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return res.status(200).json({
      status: "success",
      message: "Account and owned businesses deleted",
    });
  } catch (error) {
    console.error("Account deletion failed:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to delete the account",
    });
  }
}
