import { apiRequest, setInMemoryCsrfToken } from '../../../services/apiClient';
import type {
  AdminBooking,
  AdminBookingsFilter,
  AdminBookingsListResponse,
  AdminCalendarResponse,
  AdminCreateBookingPayload,
  AdminResourceItem,
  AdminSettingsResponse,
  AdminUpdateBookingPayload,
  AdminUser,
  AuditLogsResponse,
  CreateBlockPayload,
  DashboardSummary,
  ResourceBlock,
  UpdateSettingsResponse
} from '../types';

export async function loginAdmin(payload: {
  username: string;
  password: string;
}): Promise<AdminUser> {
  const data = await apiRequest<{ admin: AdminUser; csrfToken?: string }>(
    '/admin/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(payload)
    }
  );
  if (data.csrfToken) {
    setInMemoryCsrfToken(data.csrfToken);
  }
  return data.admin;
}

export async function logoutAdmin(): Promise<{ loggedOut: boolean }> {
  const res = await apiRequest<{ loggedOut: boolean }>('/admin/auth/logout', {
    method: 'POST'
  });
  setInMemoryCsrfToken(null);
  return res;
}

export async function getAdminMe(): Promise<AdminUser> {
  const data = await apiRequest<{ admin: AdminUser; csrfToken?: string }>(
    '/admin/auth/me'
  );
  if (data.csrfToken) {
    setInMemoryCsrfToken(data.csrfToken);
  }
  return data.admin;
}

export async function changeAdminPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ passwordUpdated: boolean }> {
  const data = await apiRequest<{
    passwordUpdated: boolean;
    csrfToken?: string;
  }>('/admin/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if (data.csrfToken) {
    setInMemoryCsrfToken(data.csrfToken);
  }
  return { passwordUpdated: data.passwordUpdated };
}

export function getDashboardSummary(): Promise<DashboardSummary> {
  return apiRequest<DashboardSummary>('/admin/dashboard/summary');
}

export function getAdminBookings(
  filters: AdminBookingsFilter
): Promise<AdminBookingsListResponse> {
  const params = new URLSearchParams();
  if (filters.date) params.set('date', filters.date);
  if (filters.resourceCode) params.set('resourceCode', filters.resourceCode);
  if (filters.status) params.set('status', filters.status);
  if (filters.search) params.set('search', filters.search);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const qs = params.toString();
  return apiRequest<AdminBookingsListResponse>(
    `/admin/bookings${qs ? `?${qs}` : ''}`
  );
}

export async function createAdminBooking(
  payload: AdminCreateBookingPayload
): Promise<AdminBooking> {
  const data = await apiRequest<{ booking: AdminBooking }>('/admin/bookings', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return data.booking;
}

export async function updateAdminBooking(
  id: string,
  payload: AdminUpdateBookingPayload
): Promise<AdminBooking> {
  const data = await apiRequest<{ booking: AdminBooking }>(
    `/admin/bookings/${id}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }
  );
  return data.booking;
}

export async function cancelAdminBooking(
  id: string,
  reason: string
): Promise<AdminBooking> {
  const data = await apiRequest<{ booking: AdminBooking }>(
    `/admin/bookings/${id}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify({ reason })
    }
  );
  return data.booking;
}

export async function completeAdminBooking(id: string): Promise<AdminBooking> {
  const data = await apiRequest<{ booking: AdminBooking }>(
    `/admin/bookings/${id}/complete`,
    {
      method: 'POST'
    }
  );
  return data.booking;
}

export async function noShowAdminBooking(id: string): Promise<AdminBooking> {
  const data = await apiRequest<{ booking: AdminBooking }>(
    `/admin/bookings/${id}/no-show`,
    {
      method: 'POST'
    }
  );
  return data.booking;
}

export function getAuditLogs(params: {
  page?: number;
  limit?: number;
  action?: string;
}): Promise<AuditLogsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.action) qs.set('action', params.action);
  const query = qs.toString();
  return apiRequest<AuditLogsResponse>(
    `/admin/audit-logs${query ? `?${query}` : ''}`
  );
}

export async function getAdminBlocks(
  activeOnly = true
): Promise<ResourceBlock[]> {
  const data = await apiRequest<{ blocks: ResourceBlock[] }>(
    `/admin/blocks?activeOnly=${String(activeOnly)}`
  );
  return data.blocks;
}

export async function createAdminBlock(
  payload: CreateBlockPayload
): Promise<ResourceBlock> {
  const data = await apiRequest<{ block: ResourceBlock }>('/admin/blocks', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return data.block;
}

export async function deleteAdminBlock(id: string): Promise<ResourceBlock> {
  const data = await apiRequest<{ block: ResourceBlock }>(
    `/admin/blocks/${id}`,
    {
      method: 'DELETE'
    }
  );
  return data.block;
}

export function getAdminCalendar(date: string): Promise<AdminCalendarResponse> {
  return apiRequest<AdminCalendarResponse>(
    `/admin/calendar?date=${encodeURIComponent(date)}`
  );
}

export function getAdminSettings(): Promise<AdminSettingsResponse> {
  return apiRequest<AdminSettingsResponse>('/admin/settings');
}

export function updateAdminSettings(
  payload: Record<string, unknown>
): Promise<UpdateSettingsResponse> {
  return apiRequest<UpdateSettingsResponse>('/admin/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function updateAdminResource(
  code: string,
  payload: Partial<AdminResourceItem>
): Promise<AdminResourceItem> {
  const data = await apiRequest<{ resource: AdminResourceItem }>(
    `/admin/resources/${encodeURIComponent(code)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }
  );
  return data.resource;
}
