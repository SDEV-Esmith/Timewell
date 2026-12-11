import { createHash } from "node:crypto";
import { prisma } from "../../config/database.js";

function hashGuestToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getPublicBookingInfo(slug: string) {
  const business = await prisma.business.findFirst({
    where: {
      slug,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      logoUrl: true,
      timezone: true,
      allowCustomerToChooseEmployee: true,
      services: {
        where: { isBookable: true },
        select: {
          id: true,
          name: true,
          description: true,
          durationMinutes: true,
          price: true,
        },
        orderBy: { name: "asc" },
      },
    },
  });

  if (!business) return null;

  return {
    ...business,
    services: business.services.map((service) => ({
      ...service,
      price: Number(service.price),
    })),
  };
}

export async function getActivePublicBusinessId(slug: string) {
  const business = await prisma.business.findFirst({
    where: {
      slug,
      status: "ACTIVE",
    },
    select: { id: true },
  });

  return business?.id ?? null;
}

export async function getGuestAppointmentByToken(token: string) {
  const appointment = await prisma.appointment.findUnique({
    where: {
      guestManageTokenHash: hashGuestToken(token),
    },
    select: {
      id: true,
      businessId: true,
      serviceId: true,
      employeeId: true,
      startAt: true,
      endAt: true,
      serviceNameSnapshot: true,
      durationMinutesSnapshot: true,
      bufferBeforeMinutesSnapshot: true,
      bufferAfterMinutesSnapshot: true,
      priceSnapshot: true,
      customerName: true,
      customerEmail: true,
      customerPhone: true,
      notes: true,
      status: true,
      source: true,
      cancelledAt: true,
      completedAt: true,
      createdAt: true,
      updatedAt: true,
      guestManageTokenExpiresAt: true,
      business: {
        select: {
          name: true,
          slug: true,
          timezone: true,
        },
      },
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  if (
    !appointment ||
    !appointment.guestManageTokenExpiresAt ||
    appointment.guestManageTokenExpiresAt <= new Date()
  ) {
    throw new Error("Invalid or expired appointment access code");
  }

  const { guestManageTokenExpiresAt: _expiresAt, ...safeAppointment } =
    appointment;

  return safeAppointment;
}
