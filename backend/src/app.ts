import express from "express";
import cors from "cors";
import { prisma } from "./config/database.js";
import authRoutes from "./modules/auth/auth.routes.js";
import { sessionMiddleware } from "./config/session.js";
import businessRoutes from "./modules/businesses/business.routes.js";
import serviceRoutes from "./modules/services/service.routes.js";
import employeeRoutes from "./modules/employees/employee.routes.js";
import availabilityRoutes from "./modules/availability/availability.routes.js";
import availabilityExceptionRoutes from "./modules/availability-exceptions/availability-exception.routes.js";
import appointmentRoutes from "./modules/appointments/appointment.routes.js";
import bookingAvailabilityRoutes from "./modules/availability/booking-availability.routes.js";
import publicBookingRoutes from "./modules/public-booking/public-booking.routes.js";
import dashboardRoutes from "./modules/dashboard/dashboard.routes.js";
import businessProfileRoutes from "./modules/businesses/business-profile.routes.js";
const app = express();
app.set("trust proxy", 1);
const allowedOrigins = (
  process.env.CORS_ORIGINS ??
  "http://localhost:5173,http://localhost:5174,http://localhost:5175"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);
app.use(express.json());
app.use(sessionMiddleware);
app.use("/api/businesses", businessRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/businesses", serviceRoutes);
app.use("/api/businesses", employeeRoutes);
app.use("/api/businesses", availabilityRoutes);
app.use("/api/businesses", availabilityExceptionRoutes);
app.use("/api/businesses", bookingAvailabilityRoutes);
app.use("/api/public", publicBookingRoutes);
app.use("/api/businesses", appointmentRoutes);
app.use("/api/businesses", dashboardRoutes);
app.use("/api/businesses", businessProfileRoutes);
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "success",
    message: "Timewell API is running",
  });
});
app.get("/api/test-db", async (_req, res) => {
  try {
    const businesses = await prisma.business.findMany();

    res.status(200).json({
      status: "success",
      message: "Database connection successful",
      businessCount: businesses.length,
    });
  } catch (error) {
    console.error("Database query failed:", error);

    res.status(500).json({
      status: "error",
      message: "Database query failed",
    });
  }
});

export default app;
