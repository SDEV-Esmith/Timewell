import "dotenv/config";
import app from "./app.js";
import { prisma } from "./config/database.js";

const PORT = process.env.PORT || 5000;
async function startServer() {
  try {
    await prisma.$connect();

    console.log("Connected to PostgreSQL");

    app.listen(Number(PORT), "0.0.0.0", () => {
      console.log(`Timewell API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start Timewell:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

startServer();
async function shutdown() {
  console.log("Shutting down Timewell...");

  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
