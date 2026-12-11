export interface AvailabilityInterval {
  id?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface EmployeeAvailability extends AvailabilityInterval {
  id: string;
  businessId: string;
  employeeId: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateAvailabilityInput {
  availability: AvailabilityInterval[];
}
