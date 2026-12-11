import argon2 from "argon2";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { prisma } from "../../config/database.js";
import type {
  RegisterInput,
  SignupInput,
  LoginInput,
} from "./auth.validation.js";

export async function registerUser(input: RegisterInput) {
  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
  });

  return prisma.user.create({
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      passwordHash,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      createdAt: true,
    },
  });
}

export async function registerOwnerWithBusiness(input: SignupInput) {
  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
  });

  const baseSlug =
    input.businessName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "business";

  const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        passwordHash,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        createdAt: true,
      },
    });

    const business = await tx.business.create({
      data: {
        name: input.businessName,
        slug,
        memberships: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        timezone: true,
        status: true,
        createdAt: true,
      },
    });

    return { user, business };
  });
}

export async function createEmailVerificationToken(userId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.emailVerificationToken.deleteMany({
      where: { userId },
    });

    await tx.emailVerificationToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  });

  return token;
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user) return null;

  const passwordMatches = await argon2.verify(
    user.passwordHash,
    input.password,
  );

  if (!passwordMatches) return null;

  let emailVerificationRequired = false;

  if (!user.emailVerifiedAt) {
    const [ownerMembership, verificationToken] = await Promise.all([
      prisma.businessMembership.findFirst({
        where: { userId: user.id, role: "OWNER" },
        select: { id: true },
      }),
      prisma.emailVerificationToken.findFirst({
        where: { userId: user.id },
        select: { id: true },
      }),
    ]);

    // A token identifies accounts created through the new owner signup flow.
    // Older accounts without one remain able to log in.
    emailVerificationRequired = Boolean(ownerMembership && verificationToken);
  }

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    emailVerificationRequired,
  };
}
