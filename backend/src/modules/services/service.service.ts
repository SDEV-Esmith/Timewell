import { prisma } from "../../config/database.js";
import type {
  CreateServiceInput,
  UpdateServiceInput,
} from "./service.validation.js";
export async function createService(
  businessId: string,
  input: CreateServiceInput,
) {
  return prisma.service.create({
    data: {
      businessId,
      name: input.name,
      description: input.description,
      durationMinutes: input.durationMinutes,
      bufferBeforeMinutes: input.bufferBeforeMinutes,
      bufferAfterMinutes: input.bufferAfterMinutes,
      price: input.price,
      isBookable: input.isBookable,
      requiresEmployee: input.requiresEmployee,
    },
    select: {
      id: true,
      businessId: true,
      name: true,
      description: true,
      durationMinutes: true,
      bufferBeforeMinutes: true,
      bufferAfterMinutes: true,
      price: true,
      isBookable: true,
      requiresEmployee: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function getBusinessServices(businessId: string) {
  return prisma.service.findMany({
    where: { businessId },
    select: {
      id: true,
      businessId: true,
      name: true,
      description: true,
      durationMinutes: true,
      bufferBeforeMinutes: true,
      bufferAfterMinutes: true,
      price: true,
      isBookable: true,
      requiresEmployee: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateService(
  businessId: string,
  serviceId: string,
  input: UpdateServiceInput,
) {
  const result = await prisma.service.updateMany({
    where: {
      id: serviceId,
      businessId,
    },
    data: input,
  });

  if (result.count === 0) {
    return null;
  }

  return prisma.service.findFirst({
    where: {
      id: serviceId,
      businessId,
    },
    select: {
      id: true,
      businessId: true,
      name: true,
      description: true,
      durationMinutes: true,
      bufferBeforeMinutes: true,
      bufferAfterMinutes: true,
      price: true,
      isBookable: true,
      requiresEmployee: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}
