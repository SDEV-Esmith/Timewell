import { apiRequest } from "./api";
import type {
  Employee,
  CreateEmployeeInput,
  UpdateEmployeeInput,
} from "../types/employee";

export async function getEmployees(businessId: string): Promise<Employee[]> {
  const data = await apiRequest(`/businesses/${businessId}/employees`);

  return data.employees;
}

export async function createEmployee(
  businessId: string,
  input: CreateEmployeeInput,
): Promise<Employee> {
  const data = await apiRequest(`/businesses/${businessId}/employees`, {
    method: "POST",
    body: JSON.stringify(input),
  });

  return data.employee;
}

export async function updateEmployee(
  businessId: string,
  employeeId: string,
  input: UpdateEmployeeInput,
): Promise<Employee> {
  const data = await apiRequest(
    `/businesses/${businessId}/employees/${employeeId}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );

  return data.employee;
}
export async function inviteEmployee(
  businessId: string,
  employeeId: string,
): Promise<void> {
  await apiRequest(
    `/businesses/${businessId}/employees/${employeeId}/invitation`,
    { method: "POST" },
  );
}
