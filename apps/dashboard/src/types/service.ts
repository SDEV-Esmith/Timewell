export type Service = {
  id: string;
  businessId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  price: number;
  isBookable: boolean;
  requiresEmployee: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateServiceInput = {
  name: string;
  description?: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  price: number;
  isBookable: boolean;
  requiresEmployee: boolean;
};
