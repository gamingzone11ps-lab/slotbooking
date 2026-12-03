import type { ResourceCode } from '../booking/types';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type BookingSource = 'CUSTOMER' | 'ADMIN';

export interface AdminUser {
  id: string;
  username: string;
  lastLoginAt: string | null;
}

export interface AdminBooking {
  id: string;
  bookingReference: string;
  resourceCode: ResourceCode;
  date: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  memberCount: number;
  selectedGame: string | null;
  pricingSnapshot: {
    basePricePerHour: number;
    additionalPersonPricePerHour: number;
    memberCount: number;
    durationMinutes: number;
    totalAmount: number;
    currency: string;
  };
  status: BookingStatus;
  source: BookingSource;
  customer: {
    name: string;
    phone: string;
  };
  notes: string;
  cancellation: {
    reason: string;
    cancelledAt: string;
    cancelledBy: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  todayDate: string;
  timezone: string;
  counts: {
    totalActiveToday: number;
    confirmedToday: number;
    completedToday: number;
    cancelledToday: number;
    noShowToday: number;
  };
  occupancy: {
    currentPeople: number;
    maxVenueCapacity: number;
    remainingCapacity: number;
    occupiedSystems: ResourceCode[];
    blockedNowCount: number;
  };
  revenue: {
    todayExpectedAmount: number;
    currency: string;
    label: string;
  };
  slotsByResource: Record<
    string,
    {
      name: string;
      available: number;
      booked: number;
      blocked: number;
      unavailable: number;
      total: number;
    }
  >;
  upcomingBookings: AdminBooking[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminBookingsListResponse {
  bookings: AdminBooking[];
  pagination: PaginationMeta;
}

export interface AdminBookingsFilter {
  date?: string;
  resourceCode?: ResourceCode | '';
  status?: BookingStatus | '';
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdminCreateBookingPayload {
  resourceCode: ResourceCode;
  date: string;
  startTime: string;
  durationMinutes: number;
  customer: {
    name: string;
    phone: string;
  };
  memberCount: number;
  selectedGame?: string | null;
  notes?: string;
}

export interface AdminUpdateBookingPayload {
  resourceCode?: ResourceCode;
  date?: string;
  startTime?: string;
  durationMinutes?: number;
  memberCount?: number;
  selectedGame?: string | null;
  customer?: {
    name?: string;
    phone?: string;
  };
  notes?: string;
  reason?: string;
}

export interface AuditLogEntry {
  id: string;
  adminUsername: string;
  action: string;
  entityType: string;
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string;
  requestId: string;
  createdAt: string;
}

export interface AuditLogsResponse {
  logs: AuditLogEntry[];
  pagination: PaginationMeta;
}

export type BlockScope = 'RESOURCE' | 'VENUE';

export interface ResourceBlock {
  id: string;
  scope: BlockScope;
  resourceCode: ResourceCode | null;
  date: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  reason: string;
  isActive: boolean;
  createdAt: string;
}

export interface CreateBlockPayload {
  scope: BlockScope;
  resourceCode?: ResourceCode | null;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string;
}

export interface CalendarLaneSlot {
  status: 'AVAILABLE' | 'BOOKED' | 'BLOCKED';
  booking: AdminBooking | null;
  block: ResourceBlock | null;
}

export interface CalendarTimelineRow {
  startTime: string;
  endTime: string;
  venueOccupancy: number;
  maxVenueCapacity: number;
  remainingVenueCapacity: number;
  lanes: Record<string, CalendarLaneSlot>;
}

export interface AdminCalendarResponse {
  date: string;
  timezone: string;
  isClosed: boolean;
  maxVenueCapacity: number;
  resources: Array<{
    code: ResourceCode;
    name: string;
    maxMembersPerBooking: number;
  }>;
  timeline: CalendarTimelineRow[];
  bookings: AdminBooking[];
  blocks: ResourceBlock[];
}

export interface AdminVenueSettings {
  shopName: string;
  shopContact: string;
  shopAddress: string;
  timezone: string;
  openingTime: string;
  closingTime: string;
  operatingDays: number[];
  closedDates: string[];
  slotDurationMinutes: number;
  maxConsecutiveSlots: number;
  maxVenueCapacity: number;
  maxAdvanceBookingDays: number;
  bookingCutoffMinutes: number;
  pricing: Record<
    ResourceCode,
    { basePricePerHour: number; additionalPersonPricePerHour: number }
  >;
  updatedAt: string;
}

export interface AdminResourceItem {
  code: ResourceCode;
  name: string;
  description: string;
  gameList: string[];
  maxMembersPerBooking: number;
  isActive: boolean;
  sortOrder: number;
}

export interface AdminSettingsResponse {
  settings: AdminVenueSettings;
  resources: AdminResourceItem[];
}

export interface SettingsWarning {
  bookingReference: string;
  date: string;
  startTime: string;
  endTime: string;
  issue: string;
}

export interface UpdateSettingsResponse extends AdminSettingsResponse {
  warnings: SettingsWarning[];
}
