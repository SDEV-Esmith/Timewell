export type EmployeeService = {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
};

export type EmployeeServiceAssignment = {
  id: string;
  businessId: string;
  employeeId: string;
  serviceId: string;
  service: EmployeeService;
};

export type Employee = {
  id: string;
  businessId: string;
  userId: string | null;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  isBookable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  services: EmployeeServiceAssignment[];
};

export type CreateEmployeeInput = {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  isBookable: boolean;
  isActive: boolean;
  serviceIds: string[];
};

export type UpdateEmployeeInput = Partial<CreateEmployeeInput>;
