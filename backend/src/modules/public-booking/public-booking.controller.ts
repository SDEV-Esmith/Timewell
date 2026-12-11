import type { Request, Response } from "express";
import { z } from "zod";
import { getAvailableSlotsSchema } from "../availability/booking-availability.validation.js";
import { getAvailableSlots } from "../availability/booking-availability.service.js";
import {
  cancelGuestAppointmentByToken,
  createAppointment,
  rescheduleGuestAppointmentByToken,
} from "../appointments/appointment.service.js";
import {
  createAppointmentSchema,
  rescheduleAppointmentSchema,
} from "../appointments/appointment.validation.js";
import {
  getActivePublicBusinessId,
  getGuestAppointmentByToken,
  getPublicBookingInfo,
} from "./public-booking.service.js";

const guestAppointmentLookupSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[a-f0-9]{64}$/),
});

const guestAppointmentRescheduleSchema = guestAppointmentLookupSchema.extend({
  startAt: rescheduleAppointmentSchema.shape.startAt,
});

export async function getGuestAppointmentByTokenController(
  req: Request,
  res: Response,
) {
  const parsed = guestAppointmentLookupSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Enter a valid appointment access code",
    });
  }

  try {
    const data = await getGuestAppointmentByToken(parsed.data.token);
    return res.json({ status: "success", data });
  } catch {
    return res.status(404).json({
      status: "error",
      message: "Invalid or expired appointment access code",
    });
  }
}

export async function cancelGuestAppointmentController(
  req: Request,
  res: Response,
) {
  const parsed = guestAppointmentLookupSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Enter a valid appointment access code",
    });
  }

  try {
    const data = await cancelGuestAppointmentByToken(parsed.data.token);
    return res.json({ status: "success", data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to cancel appointment";

    if (message.includes("Invalid or expired")) {
      return res.status(404).json({
        status: "error",
        message: "Invalid or expired appointment access code",
      });
    }

    if (message.includes("can no longer be cancelled")) {
      return res.status(409).json({ status: "error", message });
    }

    return res.status(500).json({
      status: "error",
      message: "Unable to cancel appointment",
    });
  }
}

export async function rescheduleGuestAppointmentController(
  req: Request,
  res: Response,
) {
  const parsed = guestAppointmentRescheduleSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Enter a valid access code and appointment time",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const data = await rescheduleGuestAppointmentByToken(parsed.data.token, {
      startAt: parsed.data.startAt,
    });

    return res.json({ status: "success", data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to reschedule appointment";

    if (message.includes("Invalid or expired")) {
      return res.status(404).json({
        status: "error",
        message: "Invalid or expired appointment access code",
      });
    }

    if (
      message.includes("cannot be rescheduled") ||
      message.includes("already scheduled") ||
      message.includes("already has an appointment") ||
      message.includes("outside the employee") ||
      message.includes("unavailable on this date") ||
      message.includes("must be scheduled in the future") ||
      message.includes("same business day")
    ) {
      return res.status(409).json({ status: "error", message });
    }

    return res.status(500).json({
      status: "error",
      message: "Unable to reschedule appointment",
    });
  }
}

export async function getPublicBookingInfoController(
  req: Request,
  res: Response,
) {
  const slugParam = req.params.slug;
  const slug = Array.isArray(slugParam) ? slugParam[0] : slugParam;

  if (!slug) {
    return res.status(400).json({
      status: "error",
      message: "Business slug is required",
    });
  }

  try {
    const data = await getPublicBookingInfo(slug);

    if (!data) {
      return res.status(404).json({
        status: "error",
        message: "Booking page not found",
      });
    }

    return res.json({ status: "success", data });
  } catch {
    return res.status(500).json({
      status: "error",
      message: "Unable to load booking page",
    });
  }
}

export async function getPublicAvailableSlotsController(
  req: Request,
  res: Response,
) {
  const slugParam = req.params.slug;
  const slug = Array.isArray(slugParam) ? slugParam[0] : slugParam;

  if (!slug) {
    return res.status(400).json({
      status: "error",
      message: "Business slug is required",
    });
  }

  const parsed = getAvailableSlotsSchema.safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid availability request",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const businessId = await getActivePublicBusinessId(slug);

    if (!businessId) {
      return res.status(404).json({
        status: "error",
        message: "Booking page not found",
      });
    }

    const slots = await getAvailableSlots(businessId, parsed.data);

    return res.json({ status: "success", data: slots });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    const lowerMessage = message.toLowerCase();

    if (
      lowerMessage.includes("not found") ||
      lowerMessage.includes("not bookable") ||
      lowerMessage.includes("cannot perform")
    ) {
      return res.status(404).json({ status: "error", message });
    }

    if (
      lowerMessage.includes("invalid") ||
      lowerMessage.includes("could not")
    ) {
      return res.status(400).json({ status: "error", message });
    }

    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve available appointment times",
    });
  }
}

export async function createPublicAppointmentController(
  req: Request,
  res: Response,
) {
  const slugParam = req.params.slug;
  const slug = Array.isArray(slugParam) ? slugParam[0] : slugParam;

  if (!slug) {
    return res.status(400).json({
      status: "error",
      message: "Business slug is required",
    });
  }

  const parsed = createAppointmentSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid appointment information",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const businessId = await getActivePublicBusinessId(slug);

    if (!businessId) {
      return res.status(404).json({
        status: "error",
        message: "Booking page not found",
      });
    }

    const result = await createAppointment(businessId, parsed.data, "CUSTOMER");

    return res.status(201).json({
      status: "success",
      data: result.appointment,
      guestManageToken: result.guestToken,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";

    if (
      message.includes("already has an appointment") ||
      message.includes("outside the employee") ||
      message.includes("unavailable on this date") ||
      message.includes("must be scheduled in the future") ||
      message.includes("same business day") ||
      message.includes("No employees available")
    ) {
      return res.status(409).json({ status: "error", message });
    }

    if (
      message.includes("not found") ||
      message.includes("not bookable") ||
      message.includes("cannot perform")
    ) {
      return res.status(404).json({ status: "error", message });
    }

    if (message.includes("must be selected")) {
      return res.status(400).json({ status: "error", message });
    }

    return res.status(500).json({
      status: "error",
      message: "Unable to create appointment",
    });
  }
}
