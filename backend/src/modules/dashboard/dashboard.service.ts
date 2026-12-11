import { DateTime } from "luxon";
import { prisma } from "../../config/database.js";

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "CHECKED_IN"] as const;

export async function getDashboardSummary(businessId: string) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { timezone: true },
  });

  if (!business) {
    throw new Error("Business not found");
  }

  const now = DateTime.now().setZone(business.timezone);

  if (!now.isValid) {
    throw new Error("Business has an invalid timezone");
  }

  const todayStart = now.startOf("day");
  const tomorrowStart = todayStart.plus({ days: 1 });
  const weekEnd = now.plus({ days: 7 });
  const monthStart = now.startOf("month");
  const nextMonthStart = monthStart.plus({ months: 1 });

  const [
    todaysAppointments,
    upcomingAppointments,
    customers,
    monthAppointments,
    recentActivity,
  ] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        businessId,
        status: { in: [...ACTIVE_STATUSES] },
        startAt: {
          gte: todayStart.toUTC().toJSDate(),
          lt: tomorrowStart.toUTC().toJSDate(),
        },
      },
      include: {
        service: { select: { id: true, name: true } },
        employee: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: { startAt: "asc" },
    }),

    prisma.appointment.count({
      where: {
        businessId,
        status: { in: [...ACTIVE_STATUSES] },
        startAt: {
          gt: now.toUTC().toJSDate(),
          lte: weekEnd.toUTC().toJSDate(),
        },
      },
    }),

    prisma.appointment.findMany({
      where: { businessId },
      distinct: ["customerEmail"],
      select: { customerEmail: true },
    }),

    prisma.appointment.findMany({
      where: {
        businessId,
        status: { in: ["CONFIRMED", "CHECKED_IN", "COMPLETED"] },
        startAt: {
          gte: monthStart.toUTC().toJSDate(),
          lt: nextMonthStart.toUTC().toJSDate(),
        },
      },
      select: { priceSnapshot: true },
    }),

    prisma.appointmentEvent.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        type: true,
        description: true,
        actorType: true,
        createdAt: true,
        appointment: {
          select: {
            customerName: true,
            serviceNameSnapshot: true,
          },
        },
      },
    }),
  ]);

  const bookedValueThisMonth = monthAppointments.reduce(
    (total, appointment) => total + Number(appointment.priceSnapshot),
    0,
  );

  return {
    stats: {
      todaysAppointments: todaysAppointments.length,
      upcomingAppointments,
      totalCustomers: customers.length,
      bookedValueThisMonth,
    },
    todaysSchedule: todaysAppointments,
    recentActivity,
  };
}
