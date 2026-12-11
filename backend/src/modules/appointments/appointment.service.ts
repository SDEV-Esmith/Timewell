import { randomBytes, createHash } from "node:crypto";
import { prisma } from "../../config/database.js";
import type {
  CreateAppointmentInput,
  RescheduleAppointmentInput,
  UpdateAppointmentStatusInput,
  GetBusinessAppointmentsInput,
} from "./appointment.validation.ts";
import { DateTime } from "luxon";
import { Prisma } from "../../../generated/prisma/client.js";
import { validateEmployeeWorkingHours } from "../availability/working-hours.service.js";
import { sendAppointmentNotification } from "../notifications/appointment-email.service.js";

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "CHECKED_IN"] as const;

function omitGuestManageTokenFields<
  T extends {
    guestManageTokenHash: string | null;
    guestManageTokenExpiresAt: Date | null;
  },
>(appointment: T) {
  const {
    guestManageTokenHash: _guestManageTokenHash,
    guestManageTokenExpiresAt: _guestManageTokenExpiresAt,
    ...safeAppointment
  } = appointment;

  return safeAppointment;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function checkEmployeeService(
  businessId: string,
  serviceId: string,
  employeeId?: string,
) {
  const service = await prisma.service.findFirst({
    where: {
      id: serviceId,
      businessId,
      isBookable: true,
    },
  });

  if (!service) throw new Error("Service not found or not bookable");

  // Public bookings can omit the employee; the booking flow will assign one.
  if (!employeeId) {
    return { service, employee: null };
  }

  const employee = await prisma.employee.findFirst({
    where: {
      id: employeeId,
      businessId,
      isActive: true,
      isBookable: true,
      services: {
        some: { serviceId, businessId },
      },
    },
  });

  if (!employee) {
    throw new Error("Employee cannot perform this service");
  }

  return { service, employee };
}

async function hasEmployeeConflict(
  tx: Prisma.TransactionClient,
  businessId: string,
  employeeId: string,
  startAt: Date,
  endAt: Date,
  bufferBeforeMinutes: number,
  bufferAfterMinutes: number,
  excludeAppointmentId?: string,
) {
  const newOccupiedStart = new Date(
    startAt.getTime() - bufferBeforeMinutes * 60_000,
  );

  const newOccupiedEnd = new Date(
    endAt.getTime() + bufferAfterMinutes * 60_000,
  );

  const conflicts = await tx.$queryRaw<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM "Appointment"
      WHERE "businessId" = ${businessId}::uuid
        AND "employeeId" = ${employeeId}::uuid
        AND "status" IN (
          'PENDING'::"AppointmentStatus",
          'CONFIRMED'::"AppointmentStatus",
          'CHECKED_IN'::"AppointmentStatus"
        )
        AND (
          "startAt" -
          ("bufferBeforeMinutesSnapshot" * INTERVAL '1 minute')
        ) < ${newOccupiedEnd.toISOString()}::timestamptz
        AND (
          "endAt" +
          ("bufferAfterMinutesSnapshot" * INTERVAL '1 minute')
        ) > ${newOccupiedStart.toISOString()}::timestamptz
        AND (
          ${excludeAppointmentId ?? null}::uuid IS NULL
          OR "id" <> ${excludeAppointmentId ?? null}::uuid
        )
    ) AS "exists"
  `;

  return conflicts[0]?.exists ?? false;
}

export async function createAppointment(
  businessId: string,
  input: CreateAppointmentInput,
  source: "STAFF" | "CUSTOMER" = "STAFF",
) {
  const bookingSettings = await prisma.business.findUnique({
    where: { id: businessId },
    select: { allowCustomerToChooseEmployee: true },
  });

  if (!bookingSettings) {
    throw new Error("Business not found");
  }

  const requireEmployeeChoice =
    source === "STAFF" ||
    (source === "CUSTOMER" &&
      bookingSettings.allowCustomerToChooseEmployee &&
      Boolean(input.employeeId));

  const { service, employee } = await checkEmployeeService(
    businessId,
    input.serviceId,
    requireEmployeeChoice ? input.employeeId : undefined,
  );

  if (requireEmployeeChoice && !employee) {
    throw new Error("An employee must be selected for this service");
  }
  const startAt = new Date(input.startAt);

  const endAt = new Date(startAt.getTime() + service.durationMinutes * 60_000);

  const guestToken = randomBytes(32).toString("hex");

  const result = await prisma.$transaction(
    async (tx) => {
      const candidates = employee
        ? [employee]
        : await tx.employee.findMany({
            where: {
              businessId,
              isActive: true,
              isBookable: true,
              services: {
                some: { businessId, serviceId: service.id },
              },
            },
            select: { id: true },
          });

      let assignedEmployeeId: string | null = null;

      for (const candidate of candidates) {
        try {
          await validateEmployeeWorkingHours(tx, {
            businessId,
            employeeId: candidate.id,
            serviceId: service.id,
            startAt,
            endAt,
            bufferBeforeMinutes: service.bufferBeforeMinutes,
            bufferAfterMinutes: service.bufferAfterMinutes,
          });

          const conflict = await hasEmployeeConflict(
            tx,
            businessId,
            candidate.id,
            startAt,
            endAt,
            service.bufferBeforeMinutes,
            service.bufferAfterMinutes,
          );

          if (!conflict) {
            assignedEmployeeId = candidate.id;
            break;
          }
        } catch (error) {
          if (employee) throw error;
        }
      }

      if (!assignedEmployeeId) {
        throw new Error("No employees available for this time");
      }

      const appointment = await tx.appointment.create({
        data: {
          businessId,
          serviceId: service.id,
          employeeId: assignedEmployeeId,
          startAt,
          endAt,
          serviceNameSnapshot: service.name,
          durationMinutesSnapshot: service.durationMinutes,
          bufferBeforeMinutesSnapshot: service.bufferBeforeMinutes,
          bufferAfterMinutesSnapshot: service.bufferAfterMinutes,
          priceSnapshot: service.price,
          customerName: input.customerName,
          customerEmail: input.customerEmail.toLowerCase(),
          customerPhone: input.customerPhone || null,
          notes: input.notes || null,
          employeeSelectedByCustomer:
            source === "CUSTOMER" &&
            bookingSettings.allowCustomerToChooseEmployee &&
            Boolean(input.employeeId),
          source,
          status: source === "CUSTOMER" ? "PENDING" : "CONFIRMED",
          guestManageTokenHash: hashToken(guestToken),
          guestManageTokenExpiresAt: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ),
        },
      });

      await tx.appointmentEvent.create({
        data: {
          businessId,
          appointmentId: appointment.id,
          type: "CREATED",
          newStartAt: startAt,
          newEndAt: endAt,
          actorType: source,
          description:
            source === "STAFF"
              ? "Appointment created by staff"
              : "Appointment booked online",
        },
      });

      return {
        appointment: omitGuestManageTokenFields(appointment),
        guestToken,
      };
    },
    { isolationLevel: "Serializable" },
  );
  void sendAppointmentNotification(result.appointment.id, "CREATED", result.guestToken);
  return result;
}
export async function getBusinessAppointments(
  businessId: string,
  filters: GetBusinessAppointmentsInput,
) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { timezone: true },
  });

  if (!business) {
    throw new Error("Business not found");
  }

  let dateFilter = {};

  if (filters.date) {
    const dayStart = DateTime.fromISO(filters.date, {
      zone: business.timezone,
    }).startOf("day");

    const dayEnd = dayStart.plus({ days: 1 });

    dateFilter = {
      startAt: {
        gte: dayStart.toUTC().toJSDate(),
        lt: dayEnd.toUTC().toJSDate(),
      },
    };
  }

  const appointments = await prisma.appointment.findMany({
    where: {
      businessId,
      ...dateFilter,
      ...(filters.employeeId && {
        employeeId: filters.employeeId,
      }),
      ...(filters.status && {
        status: filters.status,
      }),
    },
    include: {
      service: {
        select: { id: true, name: true },
      },
      employee: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
    orderBy: { startAt: "asc" },
  });

  return appointments.map(omitGuestManageTokenFields);
}
export async function getAppointment(
  businessId: string,
  appointmentId: string,
) {
  const appointment = await prisma.appointment.findFirst({
    where: { id: appointmentId, businessId },
    include: {
      service: true,
      employee: true,
      events: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!appointment) throw new Error("Appointment not found");

  return omitGuestManageTokenFields(appointment);
}

export async function updateAppointmentStatus(
  businessId: string,
  appointmentId: string,
  input: UpdateAppointmentStatusInput,
) {
  const result = await prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findFirst({
      where: { id: appointmentId, businessId },
    });

    if (!appointment) throw new Error("Appointment not found");

    if (
      appointment.status === "CANCELLED" ||
      appointment.status === "COMPLETED"
    ) {
      throw new Error("This appointment can no longer be updated");
    }

    const updated = await tx.appointment.update({
      where: { id: appointmentId },
      data: {
        status: input.status,
        cancelledAt: input.status === "CANCELLED" ? new Date() : null,
        completedAt: input.status === "COMPLETED" ? new Date() : null,
      },
    });

    await tx.appointmentEvent.create({
      data: {
        businessId,
        appointmentId,
        type: input.status === "CANCELLED" ? "CANCELLED" : "STATUS_CHANGED",
        description: `Status changed from ${appointment.status} to ${input.status}`,
        previousStartAt: appointment.startAt,
        previousEndAt: appointment.endAt,
        newStartAt: input.status === "CANCELLED" ? appointment.startAt : null,
        newEndAt: input.status === "CANCELLED" ? appointment.endAt : null,
        actorType: "STAFF",
      },
    });

    return omitGuestManageTokenFields(updated);
  });

  if (input.status === "CONFIRMED" || input.status === "CANCELLED") {
    void sendAppointmentNotification(
      appointmentId,
      input.status === "CONFIRMED" ? "CONFIRMED" : "CANCELLED",
    );
  }

  return result;
}

export async function rescheduleAppointment(
  businessId: string,
  appointmentId: string,
  input: RescheduleAppointmentInput,
) {
  const result = await prisma.$transaction(
    async (tx) => {
      const appointment = await tx.appointment.findFirst({
        where: { id: appointmentId, businessId },
      });

      if (!appointment) throw new Error("Appointment not found");

      if (
        appointment.status === "CANCELLED" ||
        appointment.status === "COMPLETED" ||
        appointment.status === "NO_SHOW"
      ) {
        throw new Error("This appointment cannot be rescheduled");
      }

      const startAt = new Date(input.startAt);
      if (startAt.getTime() === appointment.startAt.getTime()) {
        throw new Error("Appointment is already scheduled for that time");
      }
      const endAt = new Date(
        startAt.getTime() + appointment.durationMinutesSnapshot * 60_000,
      );

      if (!appointment.employeeId) {
        throw new Error("An employee must be assigned before rescheduling");
      }

      await validateEmployeeWorkingHours(tx, {
        businessId,
        employeeId: appointment.employeeId,
        serviceId: appointment.serviceId,
        startAt,
        endAt,
        bufferBeforeMinutes: appointment.bufferBeforeMinutesSnapshot,
        bufferAfterMinutes: appointment.bufferAfterMinutesSnapshot,
      });

      const conflict = await hasEmployeeConflict(
        tx,
        businessId,
        appointment.employeeId,
        startAt,
        endAt,
        appointment.bufferBeforeMinutesSnapshot,
        appointment.bufferAfterMinutesSnapshot,
        appointment.id,
      );

      if (conflict) {
        throw new Error(
          "This employee already has an appointment at that time",
        );
      }

      const updated = await tx.appointment.update({
        where: { id: appointment.id },
        data: { startAt, endAt },
      });

      await tx.appointmentEvent.create({
        data: {
          businessId,
          appointmentId,
          type: "RESCHEDULED",
          previousStartAt: appointment.startAt,
          previousEndAt: appointment.endAt,
          newStartAt: startAt,
          newEndAt: endAt,
          actorType: "STAFF",
          description: "Appointment rescheduled by staff",
        },
      });

      return omitGuestManageTokenFields(updated);
    },
    { isolationLevel: "Serializable" },
  );
  void sendAppointmentNotification(appointmentId, "RESCHEDULED");
  return result;
}
export async function reassignAppointmentEmployee(
  businessId: string,
  appointmentId: string,
  employeeId: string,
) {
  return prisma.$transaction(
    async (tx) => {
      const appointment = await tx.appointment.findFirst({
        where: { id: appointmentId, businessId },
      });

      if (!appointment) throw new Error("Appointment not found");

      if (appointment.status !== "PENDING") {
        throw new Error("Only pending appointments can be reassigned");
      }

      if (appointment.employeeSelectedByCustomer) {
        throw new Error("The customer selected this employee");
      }

      if (appointment.employeeId === employeeId) {
        throw new Error("This employee is already assigned");
      }

      const employee = await tx.employee.findFirst({
        where: {
          id: employeeId,
          businessId,
          isActive: true,
          isBookable: true,
          services: {
            some: {
              businessId,
              serviceId: appointment.serviceId,
            },
          },
        },
        select: { id: true },
      });

      if (!employee) {
        throw new Error("Employee cannot perform this service");
      }

      await validateEmployeeWorkingHours(tx, {
        businessId,
        employeeId: employee.id,
        serviceId: appointment.serviceId,
        startAt: appointment.startAt,
        endAt: appointment.endAt,
        bufferBeforeMinutes: appointment.bufferBeforeMinutesSnapshot,
        bufferAfterMinutes: appointment.bufferAfterMinutesSnapshot,
      });

      const conflict = await hasEmployeeConflict(
        tx,
        businessId,
        employee.id,
        appointment.startAt,
        appointment.endAt,
        appointment.bufferBeforeMinutesSnapshot,
        appointment.bufferAfterMinutesSnapshot,
        appointment.id,
      );

      if (conflict) {
        throw new Error(
          "This employee already has an appointment at that time",
        );
      }

      const updated = await tx.appointment.update({
        where: { id: appointment.id },
        data: { employeeId: employee.id },
      });

      await tx.appointmentEvent.create({
        data: {
          businessId,
          appointmentId,
          type: "EMPLOYEE_ASSIGNED",
          previousEmployeeId: appointment.employeeId,
          newEmployeeId: employee.id,
          previousStartAt: appointment.startAt,
          previousEndAt: appointment.endAt,
          newStartAt: appointment.startAt,
          newEndAt: appointment.endAt,
          actorType: "STAFF",
          description: "Employee assignment changed by staff",
        },
      });

      return omitGuestManageTokenFields(updated);
    },
    { isolationLevel: "Serializable" },
  );
}
export async function cancelAppointment(
  businessId: string,
  appointmentId: string,
) {
  return updateAppointmentStatus(businessId, appointmentId, {
    status: "CANCELLED",
  });
}
export async function cancelGuestAppointmentByToken(token: string) {
  const result = await prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findFirst({
      where: {
        guestManageTokenHash: hashToken(token),
        guestManageTokenExpiresAt: { gt: new Date() },
      },
    });

    if (!appointment) {
      throw new Error("Invalid or expired appointment access code");
    }

    if (
      appointment.status === "CANCELLED" ||
      appointment.status === "COMPLETED" ||
      appointment.status === "NO_SHOW"
    ) {
      throw new Error("This appointment can no longer be cancelled");
    }

    const cancelledAt = new Date();

    const updated = await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        status: "CANCELLED",
        cancelledAt,
        completedAt: null,
      },
    });

    await tx.appointmentEvent.create({
      data: {
        businessId: appointment.businessId,
        appointmentId: appointment.id,
        type: "CANCELLED",
        previousStartAt: appointment.startAt,
        previousEndAt: appointment.endAt,
        newStartAt: appointment.startAt,
        newEndAt: appointment.endAt,
        actorType: "CUSTOMER",
        description: "Appointment cancelled by customer",
      },
    });

    return omitGuestManageTokenFields(updated);
  });

  void sendAppointmentNotification(result.id, "CANCELLED");
  return result;
}
export async function rescheduleGuestAppointmentByToken(
  token: string,
  input: RescheduleAppointmentInput,
) {
  const result = await prisma.$transaction(
    async (tx) => {
      const appointment = await tx.appointment.findFirst({
        where: {
          guestManageTokenHash: hashToken(token),
          guestManageTokenExpiresAt: { gt: new Date() },
        },
      });

      if (!appointment) {
        throw new Error("Invalid or expired appointment access code");
      }

      if (
        appointment.status === "CANCELLED" ||
        appointment.status === "COMPLETED" ||
        appointment.status === "NO_SHOW"
      ) {
        throw new Error("This appointment cannot be rescheduled");
      }

      const startAt = new Date(input.startAt);

      if (startAt.getTime() === appointment.startAt.getTime()) {
        throw new Error("Appointment is already scheduled for that time");
      }

      const endAt = new Date(
        startAt.getTime() + appointment.durationMinutesSnapshot * 60_000,
      );

      if (!appointment.employeeId) {
        throw new Error("An employee must be assigned before rescheduling");
      }

      await validateEmployeeWorkingHours(tx, {
        businessId: appointment.businessId,
        employeeId: appointment.employeeId,
        serviceId: appointment.serviceId,
        startAt,
        endAt,
        bufferBeforeMinutes: appointment.bufferBeforeMinutesSnapshot,
        bufferAfterMinutes: appointment.bufferAfterMinutesSnapshot,
      });

      const conflict = await hasEmployeeConflict(
        tx,
        appointment.businessId,
        appointment.employeeId,
        startAt,
        endAt,
        appointment.bufferBeforeMinutesSnapshot,
        appointment.bufferAfterMinutesSnapshot,
        appointment.id,
      );

      if (conflict) {
        throw new Error(
          "This employee already has an appointment at that time",
        );
      }

      const updated = await tx.appointment.update({
        where: { id: appointment.id },
        data: { startAt, endAt },
      });

      await tx.appointmentEvent.create({
        data: {
          businessId: appointment.businessId,
          appointmentId: appointment.id,
          type: "RESCHEDULED",
          previousStartAt: appointment.startAt,
          previousEndAt: appointment.endAt,
          newStartAt: startAt,
          newEndAt: endAt,
          actorType: "CUSTOMER",
          description: "Appointment rescheduled by customer",
        },
      });

      return omitGuestManageTokenFields(updated);
    },
    { isolationLevel: "Serializable" },
  );
  void sendAppointmentNotification(result.id, "RESCHEDULED");
  return result;
}
