-- CreateEnum
CREATE TYPE "AvailabilityExceptionType" AS ENUM ('CLOSED', 'CUSTOM_HOURS');

-- AlterTable
ALTER TABLE "user_sessions" ALTER COLUMN "sess" SET DATA TYPE JSONB;
ALTER TABLE "user_sessions" RENAME CONSTRAINT "session_pkey" TO "user_sessions_pkey";

-- CreateTable
CREATE TABLE "EmployeeAvailabilityException" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "type" "AvailabilityExceptionType" NOT NULL,
    "startTime" VARCHAR(5),
    "endTime" VARCHAR(5),
    "reason" VARCHAR(255),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeAvailabilityException_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmployeeAvailabilityException_businessId_employeeId_date_idx" ON "EmployeeAvailabilityException"("businessId", "employeeId", "date");

-- AddForeignKey
ALTER TABLE "EmployeeAvailabilityException" ADD CONSTRAINT "EmployeeAvailabilityException_businessId_employeeId_fkey" FOREIGN KEY ("businessId", "employeeId") REFERENCES "Employee"("businessId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
