export type AvailabilityExceptionType = "CLOSED" | "CUSTOM_HOURS";

export interface AvailabilityException {
  id: string;
  businessId: string;
  employeeId: string;
  date: string;
  type: AvailabilityExceptionType;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAvailabilityExceptionInput {
  date: string;
  type: AvailabilityExceptionType;
  startTime?: string;
  endTime?: string;
  reason?: string;
}

export interface CreateAvailabilityExceptionsRequest {
  exceptions: CreateAvailabilityExceptionInput[];
}
