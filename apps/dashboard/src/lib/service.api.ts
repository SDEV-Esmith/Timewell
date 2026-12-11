import { apiRequest } from "./api";
import type { Service, CreateServiceInput } from "../types/service";

export async function getServices(businessId: string): Promise<Service[]> {
  const data = await apiRequest(`/businesses/${businessId}/services`);

  return data.services;
}

export async function createService(
  businessId: string,
  input: CreateServiceInput,
): Promise<Service> {
  const data = await apiRequest(`/businesses/${businessId}/services`, {
    method: "POST",
    body: JSON.stringify(input),
  });

  return data.service;
}
export async function updateService(
  businessId: string,
  serviceId: string,
  input: Partial<CreateServiceInput>,
): Promise<Service> {
  const data = await apiRequest(
    `/businesses/${businessId}/services/${serviceId}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );

  return data.service;
}
