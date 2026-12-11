import { randomUUID } from "node:crypto";
import { prisma } from "../../config/database.js";
import type {
  CreateBusinessInput,
  UpdateBookingSettingsInput,
} from "./business.validation.js";

export async function createBusiness(
  input: CreateBusinessInput,
  userId: string,
) {
  const baseSlug = input.name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

  return prisma.business.create({
    data: {
      name: input.name,
      slug,
      memberships: {
        create: {
          userId,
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
      allowCustomerToChooseEmployee: true,
      createdAt: true,
    },
  });
}
export async function getUserBusinesses(userId: string) {
  return prisma.business.findMany({
    where: {
      memberships: {
        some: {
          userId,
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
      allowCustomerToChooseEmployee: true,
      memberships: {
        where: {
          userId,
        },
        select: {
          role: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });
}
export async function updateBusinessBookingSettings(
  businessId: string,
  input: UpdateBookingSettingsInput,
) {
  return prisma.business.update({
    where: { id: businessId },
    data: {
      allowCustomerToChooseEmployee: input.allowCustomerToChooseEmployee,
    },
    select: {
      id: true,
      allowCustomerToChooseEmployee: true,
    },
  });
}
