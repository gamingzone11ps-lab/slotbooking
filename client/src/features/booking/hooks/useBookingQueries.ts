import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createBooking,
  getAvailability,
  getPublicConfig,
  getResources
} from '../services/bookingApi';
import type { CreateBookingPayload, ResourceCode } from '../types';

export function usePublicConfig() {
  return useQuery({
    queryKey: ['public-config'],
    queryFn: getPublicConfig,
    staleTime: 60_000
  });
}

export function useResources() {
  return useQuery({
    queryKey: ['resources'],
    queryFn: getResources,
    staleTime: 60_000
  });
}

export function useAvailability(
  date: string | null,
  resourceCode: ResourceCode | null
) {
  return useQuery({
    queryKey: ['availability', date, resourceCode],
    queryFn: () => getAvailability(date!, resourceCode!),
    enabled: Boolean(date && resourceCode),
    refetchInterval: 25_000,
    refetchOnWindowFocus: true
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateBookingPayload) => createBooking(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['availability'] });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ['availability'] });
    }
  });
}
