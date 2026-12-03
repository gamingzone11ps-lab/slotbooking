export type ResourceCode = 'GTA6' | 'MULTI_GAME';

export interface ResourcePricing {
  basePricePerHour: number;
  additionalPersonPricePerHour: number;
}

export interface PublicConfig {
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
  pricing: Record<ResourceCode, ResourcePricing>;
}

export interface ResourceItem {
  code: ResourceCode;
  name: string;
  description: string;
  gameList: string[];
  maxMembersPerBooking: number;
  sortOrder: number;
}

export interface DurationOption {
  hours: number;
  durationMinutes: number;
  endTime: string;
  endAt: string;
  maxBookableMembers: number;
}

export type SlotStatus = 'AVAILABLE' | 'BOOKED' | 'BLOCKED' | 'UNAVAILABLE';

export interface AvailabilitySlot {
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  remainingVenueCapacity: number;
  status: SlotStatus;
  reason: string | null;
  maxBookableMembers: number;
  maxConsecutiveHours: number;
  durationOptions: DurationOption[];
}

export interface ResourceAvailability {
  date: string;
  resourceCode: ResourceCode;
  resourceName: string;
  timezone: string;
  isClosed: boolean;
  slotDurationMinutes: number;
  maxConsecutiveSlots: number;
  maxVenueCapacity: number;
  maxMembersPerBooking: number;
  slots: AvailabilitySlot[];
}

export interface CreateBookingPayload {
  idempotencyKey: string;
  resourceCode: ResourceCode;
  date: string;
  startTime: string;
  durationMinutes: number;
  customer: {
    name: string;
    phone: string;
  };
  memberCount: number;
  selectedGame: string | null;
  notes?: string;
}

export interface ConfirmedBooking {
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
  pricing: {
    basePricePerHour: number;
    additionalPersonPricePerHour: number;
    memberCount: number;
    durationMinutes: number;
    totalAmount: number;
    currency: string;
  };
  status: string;
  customer: {
    name: string;
    phone: string;
  };
  notes: string;
  shop: {
    name: string;
    contact: string;
    address: string;
    timezone: string;
  };
  createdAt: string;
}

export interface CreateBookingResult {
  booking: ConfirmedBooking;
  deduplicated: boolean;
}
