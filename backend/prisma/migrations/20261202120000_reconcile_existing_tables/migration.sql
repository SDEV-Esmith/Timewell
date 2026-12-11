CREATE TABLE "EmployeeAvailability" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EmployeeAvailability_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmployeeAvailability_businessId_employeeId_dayOfWeek_idx"
ON "EmployeeAvailability"("businessId", "employeeId", "dayOfWeek");

ALTER TABLE "EmployeeAvailability"
ADD CONSTRAINT "EmployeeAvailability_businessId_employeeId_fkey"
FOREIGN KEY ("businessId", "employeeId")
REFERENCES "Employee"("businessId", "id")
ON DELETE CASCADE
ON UPDATE CASCADE;

CREATE TABLE "user_sessions" (
    "sid" VARCHAR NOT NULL,
    "sess" JSON NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL,
    CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);

CREATE INDEX "IDX_session_expire"
ON "user_sessions"("expire");