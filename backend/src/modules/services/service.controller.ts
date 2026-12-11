import type { Request, Response } from "express";
import {
  createServiceSchema,
  updateServiceSchema,
} from "./service.validation.js";
import {
  createService,
  getBusinessServices,
  updateService,
} from "./service.service.js";
import { prisma } from "../../config/database.js";

async function getBusinessMembership(userId: string, businessId: string) {
  return prisma.businessMembership.findUnique({
    where: {
      businessId_userId: { businessId, userId },
    },
    select: { role: true },
  });
}

function canManageServices(role: string) {
  return role === "OWNER" || role === "MANAGER";
}

export async function createServiceController(req: Request, res: Response) {
  try {
    const userId = req.session.userId;
    const businessIdParam = req.params.businessId;
    const businessId = Array.isArray(businessIdParam)
      ? businessIdParam[0]
      : businessIdParam;

    if (!businessId) {
      return res.status(400).json({
        status: "error",
        message: "Business ID is required",
      });
    }

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    const membership = await getBusinessMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    if (!canManageServices(membership.role)) {
      return res.status(403).json({
        status: "error",
        message: "Only owners and managers can manage services",
      });
    }

    const validation = createServiceSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        status: "error",
        message: "Invalid service information",
        errors: validation.error.issues,
      });
    }

    const service = await createService(businessId, validation.data);

    return res.status(201).json({
      status: "success",
      service: {
        ...service,
        price: Number(service.price),
      },
    });
  } catch (error) {
    console.error("Failed to create service:", error);

    return res.status(500).json({
      status: "error",
      message: "Failed to create service",
    });
  }
}

export async function getBusinessServicesController(
  req: Request,
  res: Response,
) {
  try {
    const userId = req.session.userId;
    const businessIdParam = req.params.businessId;
    const businessId = Array.isArray(businessIdParam)
      ? businessIdParam[0]
      : businessIdParam;

    if (!businessId) {
      return res.status(400).json({
        status: "error",
        message: "Invalid business ID",
      });
    }

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    const membership = await getBusinessMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    const services = await getBusinessServices(businessId);

    return res.status(200).json({
      status: "success",
      services: services.map((service) => ({
        ...service,
        price: Number(service.price),
      })),
    });
  } catch (error) {
    console.error("Failed to retrieve services:", error);

    return res.status(500).json({
      status: "error",
      message: "Failed to retrieve services",
    });
  }
}

export async function updateServiceController(req: Request, res: Response) {
  try {
    const userId = req.session.userId;
    const businessIdParam = req.params.businessId;
    const serviceIdParam = req.params.serviceId;
    const businessId = Array.isArray(businessIdParam)
      ? businessIdParam[0]
      : businessIdParam;
    const serviceId = Array.isArray(serviceIdParam)
      ? serviceIdParam[0]
      : serviceIdParam;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    if (!businessId || !serviceId) {
      return res.status(400).json({
        status: "error",
        message: "Invalid business or service ID",
      });
    }

    const membership = await getBusinessMembership(userId, businessId);

    if (!membership) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this business",
      });
    }

    if (!canManageServices(membership.role)) {
      return res.status(403).json({
        status: "error",
        message: "Only owners and managers can manage services",
      });
    }

    const validation = updateServiceSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        status: "error",
        message: "Invalid service information",
        errors: validation.error.issues,
      });
    }

    if (Object.keys(validation.data).length === 0) {
      return res.status(400).json({
        status: "error",
        message: "At least one field must be provided",
      });
    }

    const service = await updateService(businessId, serviceId, validation.data);

    if (!service) {
      return res.status(404).json({
        status: "error",
        message: "Service not found",
      });
    }

    return res.status(200).json({
      status: "success",
      service: {
        ...service,
        price: Number(service.price),
      },
    });
  } catch (error) {
    console.error("Failed to update service:", error);

    return res.status(500).json({
      status: "error",
      message: "Failed to update service",
    });
  }
}
