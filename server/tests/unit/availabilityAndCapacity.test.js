import { describe, it, expect } from 'vitest';
import {
  calculateMaxConcurrentOccupancy,
  generateDailySlots,
  getResourceAvailability,
  intervalsOverlap,
  validateBookingInterval
} from '../../src/services/availabilityService.js';
import { parseLocalDateTime } from '../../src/utils/timezone.js';

const SETTINGS = {
  timezone: 'Asia/Kolkata',
  openingTime: '10:00',
  closingTime: '23:00',
  operatingDays: [0, 1, 2, 3, 4, 5, 6],
  closedDates: [],
  slotDurationMinutes: 60,
  maxConsecutiveSlots: 3,
  maxVenueCapacity: 6,
  maxAdvanceBookingDays: 7,
  bookingCutoffMinutes: 15
};

const GTA6 = {
  _id: 'res-gta6',
  code: 'GTA6',
  name: 'GTA 6',
  maxMembersPerBooking: 4,
  isActive: true
};

const MULTI_GAME = {
  _id: 'res-multi',
  code: 'MULTI_GAME',
  name: 'Multi-Game PS',
  maxMembersPerBooking: 4,
  isActive: true
};

function ist(dateStr, timeStr) {
  return parseLocalDateTime(dateStr, timeStr, 'Asia/Kolkata').utcDate;
}

describe('availabilityService & concurrent capacity algorithm', () => {
  it('treats intervals as half-open [start, end)', () => {
    expect(
      intervalsOverlap(
        ist('2026-12-10', '12:00'),
        ist('2026-12-10', '13:00'),
        ist('2026-12-10', '13:00'),
        ist('2026-12-10', '14:00')
      )
    ).toBe(false);

    expect(
      intervalsOverlap(
        ist('2026-12-10', '12:00'),
        ist('2026-12-10', '14:00'),
        ist('2026-12-10', '13:00'),
        ist('2026-12-10', '15:00')
      )
    ).toBe(true);
  });

  it('computes peak concurrent occupancy across non-aligned overlapping bookings', () => {
    // 14:00-15:00 -> 4 people; 15:00-16:00 -> 4 people; 14:30-15:30 -> 2 people
    // Peak occurs in [14:30, 15:00) and [15:00, 15:30) = 4 + 2 = 6 (NOT 4 + 4 + 2 = 10)
    const bookings = [
      {
        startAt: ist('2026-12-10', '14:00'),
        endAt: ist('2026-12-10', '15:00'),
        memberCount: 4,
        status: 'CONFIRMED'
      },
      {
        startAt: ist('2026-12-10', '15:00'),
        endAt: ist('2026-12-10', '16:00'),
        memberCount: 4,
        status: 'CONFIRMED'
      },
      {
        startAt: ist('2026-12-10', '14:30'),
        endAt: ist('2026-12-10', '15:30'),
        memberCount: 2,
        status: 'CONFIRMED'
      }
    ];

    const result = calculateMaxConcurrentOccupancy(
      ist('2026-12-10', '14:00'),
      ist('2026-12-10', '16:00'),
      bookings
    );

    expect(result.maxOccupancy).toBe(6);
  });

  it('generates 13 hourly slots from 10:00 to 23:00 and respects closedDates', () => {
    const openDay = generateDailySlots('2026-12-10', SETTINGS);
    expect(openDay.isClosed).toBe(false);
    expect(openDay.slots).toHaveLength(13);
    expect(openDay.slots[0].startTime).toBe('10:00');
    expect(openDay.slots[12].startTime).toBe('22:00');
    expect(openDay.slots[12].endTime).toBe('23:00');

    const closedDay = generateDailySlots('2026-12-10', {
      ...SETTINGS,
      closedDates: ['2026-12-10']
    });
    expect(closedDay.isClosed).toBe(true);
    expect(closedDay.slots).toHaveLength(0);
  });

  it('evaluates cutoff, blocks, cross-system capacity, and consecutive durations', () => {
    const now = ist('2026-12-10', '11:46'); // 12:00 is 14 mins away (< 15 min cutoff)
    const bookings = [
      {
        _id: 'b1',
        resourceId: GTA6._id,
        startAt: ist('2026-12-10', '17:00'),
        endAt: ist('2026-12-10', '18:00'),
        memberCount: 4,
        status: 'CONFIRMED'
      }
    ];
    const blocks = [
      {
        _id: 'blk1',
        resourceId: MULTI_GAME._id,
        scope: 'RESOURCE',
        startAt: ist('2026-12-10', '15:00'),
        endAt: ist('2026-12-10', '16:00'),
        isActive: true
      }
    ];

    const multiAvail = getResourceAvailability({
      dateStr: '2026-12-10',
      resource: MULTI_GAME,
      settings: SETTINGS,
      bookings,
      blocks,
      now
    });

    const slot10 = multiAvail.slots.find((s) => s.startTime === '10:00');
    const slot12 = multiAvail.slots.find((s) => s.startTime === '12:00');
    const slot13 = multiAvail.slots.find((s) => s.startTime === '13:00');
    const slot15 = multiAvail.slots.find((s) => s.startTime === '15:00');
    const slot17 = multiAvail.slots.find((s) => s.startTime === '17:00');

    expect(slot10.status).toBe('UNAVAILABLE');
    expect(slot10.reason).toBe('SLOT_PASSED');

    expect(slot12.status).toBe('UNAVAILABLE');
    expect(slot12.reason).toBe('CUTOFF_PASSED');

    expect(slot13.status).toBe('AVAILABLE');
    // 13:00 & 14:00 are free, 15:00 is blocked => max 2 consecutive hours
    expect(slot13.maxConsecutiveHours).toBe(2);

    expect(slot15.status).toBe('BLOCKED');
    expect(slot15.reason).toBe('RESOURCE_BLOCKED');

    // 17:00 has 4 people on GTA6, so Multi-Game PS is available for max 2 people
    expect(slot17.status).toBe('AVAILABLE');
    expect(slot17.remainingVenueCapacity).toBe(2);
    expect(slot17.maxBookableMembers).toBe(2);
  });

  it('rejects intervals crossing closing time or exceeding capacity', () => {
    const now = ist('2026-12-10', '09:00');
    expect(() =>
      validateBookingInterval({
        resource: GTA6,
        settings: SETTINGS,
        startAt: ist('2026-12-10', '22:00'),
        endAt: ist('2026-12-11', '00:00'),
        memberCount: 2,
        existingBookings: [],
        activeBlocks: [],
        now
      })
    ).toThrow(/operating hours/);

    expect(() =>
      validateBookingInterval({
        resource: MULTI_GAME,
        settings: SETTINGS,
        startAt: ist('2026-12-10', '17:00'),
        endAt: ist('2026-12-10', '18:00'),
        memberCount: 3,
        existingBookings: [
          {
            _id: 'b1',
            resourceId: GTA6._id,
            startAt: ist('2026-12-10', '17:00'),
            endAt: ist('2026-12-10', '18:00'),
            memberCount: 4,
            status: 'CONFIRMED'
          }
        ],
        activeBlocks: [],
        now
      })
    ).toThrow(/Only 2 spot\(s\) remaining/);
  });
});
