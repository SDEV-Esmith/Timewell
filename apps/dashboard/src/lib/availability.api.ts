import { apiRequest } from "./api";
import type {
  EmployeeAvailability,
  UpdateAvailabilityInput,
} from "../types/availability";

interface AvailabilityResponse {
  status: string;
  data: EmployeeAvailability[];
}

export async function getEmployeeAvailability(
  businessId: string,
  employeeId: string,
): Promise<EmployeeAvailability[]> {
  const response = (await apiRequest(
    `/businesses/${businessId}/employees/${employeeId}/availability`,
  )) as AvailabilityResponse;

  return response.data;
}

export async function updateEmployeeAvailability(
  businessId: string,
  employeeId: string,
  input: UpdateAvailabilityInput,
): Promise<EmployeeAvailability[]> {
  const response = (await apiRequest(
    `/businesses/${businessId}/employees/${employeeId}/availability`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  )) as AvailabilityResponse;

  return response.data;
}
