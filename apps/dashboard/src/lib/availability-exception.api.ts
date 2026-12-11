import { apiRequest } from "./api";
import type {
  AvailabilityException,
  CreateAvailabilityExceptionsRequest,
} from "../types/availability-exception";

interface AvailabilityExceptionsResponse {
  status: string;
  data: AvailabilityException[];
}

export async function getEmployeeAvailabilityExceptions(
  businessId: string,
  employeeId: string,
): Promise<AvailabilityException[]> {
  const response = (await apiRequest(
    `/businesses/${businessId}/employees/${employeeId}/availability-exceptions`,
  )) as AvailabilityExceptionsResponse;

  return response.data;
}

export async function createEmployeeAvailabilityExceptions(
  businessId: string,
  employeeId: string,
  input: CreateAvailabilityExceptionsRequest,
): Promise<AvailabilityException[]> {
  const response = (await apiRequest(
    `/businesses/${businessId}/employees/${employeeId}/availability-exceptions`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  )) as AvailabilityExceptionsResponse;

  return response.data;
}

export async function deleteEmployeeAvailabilityException(
  businessId: string,
  employeeId: string,
  exceptionId: string,
): Promise<void> {
  await apiRequest(
    `/businesses/${businessId}/employees/${employeeId}/availability-exceptions/${exceptionId}`,
    {
      method: "DELETE",
    },
  );
}
