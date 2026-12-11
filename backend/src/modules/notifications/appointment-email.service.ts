import { DateTime } from "luxon";
import { prisma } from "../../config/database.js";

type AppointmentEmailEvent =
  | "CREATED"
  | "CONFIRMED"
  | "CANCELLED"
  | "RESCHEDULED";

let warnedAboutMissingEmailSettings = false;

function formatAppointmentTime(value: Date, timezone: string) {
  return DateTime.fromJSDate(value)
    .setZone(timezone)
    .toLocaleString(DateTime.DATETIME_MED);
}

async function sendEmail(to: string[], subject: string, text: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    if (!warnedAboutMissingEmailSettings) {
      console.warn(
        "Appointment emails are disabled. Configure RESEND_API_KEY and EMAIL_FROM to enable them.",
      );
      warnedAboutMissingEmailSettings = true;
    }
    return;
  }

  if (to.length === 0) return;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject, text }),
  });

  if (!response.ok) {
    console.error(`Appointment email send failed (Resend HTTP ${response.status}).`);
  }
}

export async function sendAppointmentNotification(
  appointmentId: string,
  event: AppointmentEmailEvent,
  guestAccessCode?: string,
) {
  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        startAt: true,
        endAt: true,
        serviceNameSnapshot: true,
        customerName: true,
        customerEmail: true,
        status: true,
        source: true,
        business: {
          select: {
            name: true,
            slug: true,
            email: true,
            timezone: true,
            memberships: {
              where: { role: "OWNER" },
              select: { user: { select: { email: true } } },
            },
          },
        },
        employee: {
          select: { firstName: true, lastName: true },
        },
      },
    });

    if (!appointment) return;

    const businessEmail = appointment.business.email
      ? [appointment.business.email]
      : appointment.business.memberships.map((membership) => membership.user.email);
    const when = formatAppointmentTime(
      appointment.startAt,
      appointment.business.timezone,
    );
    const employeeName = appointment.employee
      ? `${appointment.employee.firstName} ${appointment.employee.lastName}`
      : "To be assigned";
    const bookingUrl = `${(process.env.BOOKING_APP_URL ?? "http://localhost:5174").replace(/\/$/, "")}/${appointment.business.slug}`;

    if (event === "CREATED" && appointment.source === "CUSTOMER") {
      const customerText = [
        `Hi ${appointment.customerName},`,
        "",
        `We received your appointment request with ${appointment.business.name}.`,
        `Service: ${appointment.serviceNameSnapshot}`,
        `Date and time: ${when}`,
        `Employee: ${employeeName}`,
        "Status: Pending business confirmation",
        "",
        `Manage your appointment: ${bookingUrl}`,
        guestAccessCode ? `Your private access code: ${guestAccessCode}` : "",
        "Keep your access code private. Anyone with it can manage this appointment.",
      ]
        .filter(Boolean)
        .join("\n");

      await Promise.all([
        sendEmail(
          [appointment.customerEmail],
          `We received your appointment request with ${appointment.business.name}`,
          customerText,
        ),
        sendEmail(
          businessEmail,
          `New appointment request: ${appointment.serviceNameSnapshot}`,
          [
            `A customer requested an appointment with ${appointment.business.name}.`,
            `Customer: ${appointment.customerName} (${appointment.customerEmail})`,
            `Service: ${appointment.serviceNameSnapshot}`,
            `Date and time: ${when}`,
            `Employee: ${employeeName}`,
            "Review this request in the Timewell dashboard.",
          ].join("\n"),
        ),
      ]);
      return;
    }

    let subject: string;
    let firstLine: string;

    if (event === "CREATED") {
      subject = `Appointment scheduled with ${appointment.business.name}`;
      firstLine = "Your appointment has been scheduled.";
    } else if (event === "CONFIRMED") {
      subject = `Appointment confirmed with ${appointment.business.name}`;
      firstLine = "Your appointment request has been confirmed.";
    } else if (event === "CANCELLED") {
      subject = `Appointment cancelled with ${appointment.business.name}`;
      firstLine = "Your appointment has been cancelled.";
    } else {
      subject = `Appointment time updated with ${appointment.business.name}`;
      firstLine = "Your appointment has been rescheduled.";
    }

    await sendEmail(
      [appointment.customerEmail],
      subject,
      [
        `Hi ${appointment.customerName},`,
        "",
        firstLine,
        `Business: ${appointment.business.name}`,
        `Service: ${appointment.serviceNameSnapshot}`,
        `Date and time: ${when}`,
        `Employee: ${employeeName}`,
        `Status: ${appointment.status.replaceAll("_", " ")}`,
        "",
        `Manage your appointment: ${bookingUrl}`,
        "Use the private access code you received when you booked.",
      ].join("\n"),
    );
  } catch (error) {
    console.error("Could not send appointment notification email:", error);
  }
}
