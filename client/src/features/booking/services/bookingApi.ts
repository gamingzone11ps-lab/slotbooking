import { apiRequest } from '../../../services/apiClient';
import type {
  CreateBookingPayload,
  CreateBookingResult,
  PublicConfig,
  ResourceAvailability,
  ResourceCode,
  ResourceItem
} from '../types';

export function getPublicConfig(): Promise<PublicConfig> {
  return apiRequest<PublicConfig>('/public/config');
}

export async function getResources(): Promise<ResourceItem[]> {
  const data = await apiRequest<{ resources: ResourceItem[] }>('/resources');
  return data.resources;
}

export function getAvailability(
  date: string,
  resourceCode: ResourceCode
): Promise<ResourceAvailability> {
  const params = new URLSearchParams({ date, resourceCode });
  return apiRequest<ResourceAvailability>(`/availability?${params.toString()}`);
}

export function createBooking(
  payload: CreateBookingPayload
): Promise<CreateBookingResult> {
  return apiRequest<CreateBookingResult>('/bookings', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}
