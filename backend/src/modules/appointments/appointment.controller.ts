import type { Request, Response } from "express";
import {
  cancelAppointment,
  createAppointment,
  getAppointment,
  getBusinessAppointments,
  reassignAppointmentEmployee,
  rescheduleAppointment,
  updateAppointmentStatus,
} from "./appointment.service.js";
import {
  createAppointmentSchema,
  getBusinessAppointmentsSchema,
  reassignAppointmentEmployeeSchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema,
} from "./appointment.validation.js";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function sendAppointmentError(res: Response, error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;

  if (message.includes("not found")) {
    return res.status(404).json({ status: "error", message });
  }

  if (
    message.includes("cannot") ||
    message.includes("already") ||
    message.includes("outside") ||
    message.includes("unavailable") ||
    message.includes("must be scheduled") ||
    message.includes("must be assigned") ||
    message.includes("Only pending") ||
    message.includes("already has an appointment")
  ) {
    return res.status(409).json({ status: "error", message });
  }

  return res.status(500).json({ status: "error", message: fallback });
}

export async function createAppointmentController(req: Request, res: Response) {
  const businessId = getParam(req.params.businessId);
  if (!businessId) {
    return res.status(400).json({ status: "error", message: "Business ID is required" });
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
    const result = await createAppointment(businessId, parsed.data, "STAFF");
    return res.status(201).json({
      status: "success",
      data: result.appointment,
      guestManageToken: result.guestToken,
    });
  } catch (error) {
    return sendAppointmentError(res, error, "Unable to create appointment");
  }
}

export async function getBusinessAppointmentsController(
  req: Request,
  res: Response,
) {
  const businessId = getParam(req.params.businessId);
  if (!businessId) {
    return res.status(400).json({ status: "error", message: "Business ID is required" });
  }

  const parsed = getBusinessAppointmentsSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid appointment filters",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const data = await getBusinessAppointments(businessId, parsed.data);
    return res.json({ status: "success", data });
  } catch (error) {
    return sendAppointmentError(res, error, "Unable to retrieve appointments");
  }
}

export async function getAppointmentController(req: Request, res: Response) {
  const businessId = getParam(req.params.businessId);
  const appointmentId = getParam(req.params.appointmentId);
  if (!businessId || !appointmentId) {
    return res.status(400).json({ status: "error", message: "Appointment ID is required" });
  }

  try {
    const data = await getAppointment(businessId, appointmentId);
    return res.json({ status: "success", data });
  } catch (error) {
    return sendAppointmentError(res, error, "Unable to retrieve appointment");
  }
}

export async function updateAppointmentStatusController(
  req: Request,
  res: Response,
) {
  const businessId = getParam(req.params.businessId);
  const appointmentId = getParam(req.params.appointmentId);
  if (!businessId || !appointmentId) {
    return res.status(400).json({ status: "error", message: "Appointment ID is required" });
  }

  const parsed = updateAppointmentStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid appointment status",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const data = await updateAppointmentStatus(businessId, appointmentId, parsed.data);
    return res.json({ status: "success", data });
  } catch (error) {
    return sendAppointmentError(res, error, "Unable to update appointment status");
  }
}

export async function reassignAppointmentEmployeeController(
  req: Request,
  res: Response,
) {
  const businessId = getParam(req.params.businessId);
  const appointmentId = getParam(req.params.appointmentId);
  if (!businessId || !appointmentId) {
    return res.status(400).json({ status: "error", message: "Appointment ID is required" });
  }

  const parsed = reassignAppointmentEmployeeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid employee assignment",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const data = await reassignAppointmentEmployee(
      businessId,
      appointmentId,
      parsed.data.employeeId,
    );
    return res.json({ status: "success", data });
  } catch (error) {
    return sendAppointmentError(res, error, "Unable to assign employee");
  }
}

export async function rescheduleAppointmentController(
  req: Request,
  res: Response,
) {
  const businessId = getParam(req.params.businessId);
  const appointmentId = getParam(req.params.appointmentId);
  if (!businessId || !appointmentId) {
    return res.status(400).json({ status: "error", message: "Appointment ID is required" });
  }

  const parsed = rescheduleAppointmentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: "error",
      message: "Invalid appointment time",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const data = await rescheduleAppointment(businessId, appointmentId, parsed.data);
    return res.json({ status: "success", data });
  } catch (error) {
    return sendAppointmentError(res, error, "Unable to reschedule appointment");
  }
}

export async function cancelAppointmentController(req: Request, res: Response) {
  const businessId = getParam(req.params.businessId);
  const appointmentId = getParam(req.params.appointmentId);
  if (!businessId || !appointmentId) {
    return res.status(400).json({ status: "error", message: "Appointment ID is required" });
  }

  try {
    const data = await cancelAppointment(businessId, appointmentId);
    return res.json({ status: "success", data });
  } catch (error) {
    return sendAppointmentError(res, error, "Unable to cancel appointment");
  }
}
