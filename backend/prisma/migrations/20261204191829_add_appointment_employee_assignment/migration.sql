-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "employeeSelectedByCustomer" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "AppointmentEvent" ADD COLUMN     "newEmployeeId" UUID,
ADD COLUMN     "previousEmployeeId" UUID;
