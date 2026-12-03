import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelAdminBooking,
  changeAdminPassword,
  completeAdminBooking,
  createAdminBlock,
  createAdminBooking,
  deleteAdminBlock,
  getAdminBlocks,
  getAdminBookings,
  getAdminCalendar,
  getAdminMe,
  getAdminSettings,
  getAuditLogs,
  getDashboardSummary,
  loginAdmin,
  logoutAdmin,
  noShowAdminBooking,
  updateAdminBooking,
  updateAdminResource,
  updateAdminSettings
} from '../services/adminApi';
import type {
  AdminBookingsFilter,
  AdminCreateBookingPayload,
  AdminResourceItem,
  AdminUpdateBookingPayload,
  CreateBlockPayload
} from '../types';

export function useAdminMe() {
  return useQuery({
    queryKey: ['admin-me'],
    queryFn: getAdminMe,
    retry: false,
    staleTime: 60_000
  });
}

export function useAdminLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: loginAdmin,
    onSuccess: (admin) => {
      queryClient.setQueryData(['admin-me'], admin);
    }
  });
}

export function useAdminLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logoutAdmin,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['admin-me'] });
      queryClient.removeQueries({ queryKey: ['admin-dashboard'] });
      queryClient.removeQueries({ queryKey: ['admin-bookings'] });
      queryClient.removeQueries({ queryKey: ['admin-audit-logs'] });
    }
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: changeAdminPassword
  });
}

export function useDashboardSummary() {
  return useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: getDashboardSummary,
    refetchInterval: 30_000
  });
}

export function useAdminBookings(filters: AdminBookingsFilter) {
  return useQuery({
    queryKey: ['admin-bookings', filters],
    queryFn: () => getAdminBookings(filters)
  });
}

function invalidateBookingCaches(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
  void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
  void queryClient.invalidateQueries({ queryKey: ['admin-calendar'] });
  void queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
  void queryClient.invalidateQueries({ queryKey: ['availability'] });
}

export function useCreateAdminBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AdminCreateBookingPayload) =>
      createAdminBooking(payload),
    onSuccess: () => invalidateBookingCaches(queryClient)
  });
}

export function useUpdateAdminBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: AdminUpdateBookingPayload;
    }) => updateAdminBooking(id, payload),
    onSuccess: () => invalidateBookingCaches(queryClient)
  });
}

export function useCancelAdminBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      cancelAdminBooking(id, reason),
    onSuccess: () => invalidateBookingCaches(queryClient)
  });
}

export function useCompleteAdminBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => completeAdminBooking(id),
    onSuccess: () => invalidateBookingCaches(queryClient)
  });
}

export function useNoShowAdminBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => noShowAdminBooking(id),
    onSuccess: () => invalidateBookingCaches(queryClient)
  });
}

export function useAuditLogs(params: {
  page?: number;
  limit?: number;
  action?: string;
}) {
  return useQuery({
    queryKey: ['admin-audit-logs', params],
    queryFn: () => getAuditLogs(params)
  });
}

export function useAdminBlocks(activeOnly = true) {
  return useQuery({
    queryKey: ['admin-blocks', activeOnly],
    queryFn: () => getAdminBlocks(activeOnly)
  });
}

export function useCreateAdminBlock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBlockPayload) => createAdminBlock(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-blocks'] });
      invalidateBookingCaches(queryClient);
    }
  });
}

export function useDeleteAdminBlock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAdminBlock(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-blocks'] });
      invalidateBookingCaches(queryClient);
    }
  });
}

export function useAdminCalendar(date: string) {
  return useQuery({
    queryKey: ['admin-calendar', date],
    queryFn: () => getAdminCalendar(date),
    enabled: Boolean(date)
  });
}

export function useAdminSettings() {
  return useQuery({
    queryKey: ['admin-settings'],
    queryFn: getAdminSettings
  });
}

export function useUpdateAdminSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      updateAdminSettings(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      void queryClient.invalidateQueries({ queryKey: ['public-config'] });
      invalidateBookingCaches(queryClient);
    }
  });
}

export function useUpdateAdminResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      payload
    }: {
      code: string;
      payload: Partial<AdminResourceItem>;
    }) => updateAdminResource(code, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      void queryClient.invalidateQueries({ queryKey: ['resources'] });
      invalidateBookingCaches(queryClient);
    }
  });
}
