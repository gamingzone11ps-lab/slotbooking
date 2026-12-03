import { DateTime } from 'luxon';
import { AppError, ERROR_CODES } from '../utils/AppError.js';
import {
  formatLocalTime,
  getDayDifferenceFromToday,
  getLocalDayInfo,
  parseLocalDateTime
} from '../utils/timezone.js';

function toEpochMs(value) {
  return value instanceof Date ? value.getTime() : Number(value);
}

export function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  return toEpochMs(aStart) < toEpochMs(bEnd) && toEpochMs(aEnd) > toEpochMs(bStart);
}

/**
 * Pure segment-boundary sweep over [requestedStart, requestedEnd) to compute
 * peak concurrent venue occupancy across all confirmed bookings.
 */
export function calculateMaxConcurrentOccupancy(
  requestedStart,
  requestedEnd,
  overlappingBookings
) {
  const reqStartMs = toEpochMs(requestedStart);
  const reqEndMs = toEpochMs(requestedEnd);

  if (reqEndMs <= reqStartMs) {
    return { maxOccupancy: 0, segments: [] };
  }

  const activeBookings = (overlappingBookings || [])
    .filter((b) => !b.status || b.status === 'CONFIRMED')
    .map((b) => ({
      startMs: toEpochMs(b.startAt),
      endMs: toEpochMs(b.endAt),
      memberCount: Number(b.memberCount) || 0
    }))
    .filter(
      (b) =>
        b.memberCount > 0 &&
        b.startMs < reqEndMs &&
        b.endMs > reqStartMs
    );

  if (activeBookings.length === 0) {
    return {
      maxOccupancy: 0,
      segments: [{ startMs: reqStartMs, endMs: reqEndMs, occupancy: 0 }]
    };
  }

  const boundarySet = new Set([reqStartMs, reqEndMs]);
  for (const booking of activeBookings) {
    boundarySet.add(Math.max(reqStartMs, booking.startMs));
    boundarySet.add(Math.min(reqEndMs, booking.endMs));
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);
  const segments = [];
  let maxOccupancy = 0;

  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1];
    if (segEnd <= segStart) continue;

    let occupancy = 0;
    for (const booking of activeBookings) {
      if (booking.startMs <= segStart && booking.endMs >= segEnd) {
        occupancy += booking.memberCount;
      }
    }

    if (occupancy > maxOccupancy) {
      maxOccupancy = occupancy;
    }

    segments.push({ startMs: segStart, endMs: segEnd, occupancy });
  }

  return { maxOccupancy, segments };
}

export function getOperatingBoundsForDate(dateStr, settings) {
  const dayInfo = getLocalDayInfo(dateStr, settings.timezone);
  const isOperatingDay = (settings.operatingDays || []).includes(dayInfo.dayOfWeek);
  const isHoliday = (settings.closedDates || []).includes(dateStr);
  const isClosed = !isOperatingDay || isHoliday;

  const { dt: openingDt, utcDate: openingUtc } = parseLocalDateTime(
    dateStr,
    settings.openingTime,
    settings.timezone
  );
  const { dt: closingDt, utcDate: closingUtc } = parseLocalDateTime(
    dateStr,
    settings.closingTime,
    settings.timezone
  );

  return {
    ...dayInfo,
    isClosed,
    openingDt,
    closingDt,
    openingUtc,
    closingUtc
  };
}

export function generateDailySlots(dateStr, settings) {
  const bounds = getOperatingBoundsForDate(dateStr, settings);
  if (bounds.isClosed || bounds.closingDt <= bounds.openingDt) {
    return { ...bounds, slots: [] };
  }

  const slotMinutes = Number(settings.slotDurationMinutes) || 60;
  const slots = [];
  let cursor = bounds.openingDt;

  while (true) {
    const next = cursor.plus({ minutes: slotMinutes });
    if (next > bounds.closingDt) break;

    slots.push({
      startTime: cursor.toFormat('HH:mm'),
      endTime: next.toFormat('HH:mm'),
      startAt: cursor.toJSDate(),
      endAt: next.toJSDate(),
      durationMinutes: slotMinutes
    });

    cursor = next;
  }

  return { ...bounds, slots };
}

export function getResourceAvailability({
  dateStr,
  resource,
  settings,
  bookings,
  blocks,
  now = new Date()
}) {
  const dayDiff = getDayDifferenceFromToday(dateStr, settings.timezone, now);
  if (dayDiff < 0) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Cannot view availability for past dates.'
    );
  }
  if (dayDiff >= settings.maxAdvanceBookingDays) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      `Bookings are only open up to ${settings.maxAdvanceBookingDays} days in advance.`
    );
  }

  const { isClosed, slots } = generateDailySlots(dateStr, settings);
  const resourceIdStr = resource._id.toString();
  const confirmedBookings = (bookings || []).filter(
    (b) => b.status === 'CONFIRMED'
  );
  const activeBlocks = (blocks || []).filter((blk) => blk.isActive !== false);

  const nowMs = now.getTime();
  const cutoffMs = (Number(settings.bookingCutoffMinutes) || 0) * 60_000;

  const evaluatedSlots = slots.map((slot) => {
    const slotStartMs = slot.startAt.getTime();
    const { maxOccupancy } = calculateMaxConcurrentOccupancy(
      slot.startAt,
      slot.endAt,
      confirmedBookings
    );
    const remainingVenueCapacity = Math.max(
      0,
      Number(settings.maxVenueCapacity) - maxOccupancy
    );

    const baseSlot = {
      startTime: slot.startTime,
      endTime: slot.endTime,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
      durationMinutes: slot.durationMinutes,
      remainingVenueCapacity
    };

    if (slotStartMs <= nowMs) {
      return {
        ...baseSlot,
        status: 'UNAVAILABLE',
        reason: 'SLOT_PASSED',
        maxBookableMembers: 0
      };
    }

    if (slotStartMs - nowMs < cutoffMs) {
      return {
        ...baseSlot,
        status: 'UNAVAILABLE',
        reason: 'CUTOFF_PASSED',
        maxBookableMembers: 0
      };
    }

    const overlappingBlock = activeBlocks.find(
      (blk) =>
        intervalsOverlap(slot.startAt, slot.endAt, blk.startAt, blk.endAt) &&
        (blk.scope === 'VENUE' ||
          (blk.resourceId && blk.resourceId.toString() === resourceIdStr))
    );

    if (overlappingBlock) {
      return {
        ...baseSlot,
        status: 'BLOCKED',
        reason:
          overlappingBlock.scope === 'VENUE'
            ? 'VENUE_BLOCKED'
            : 'RESOURCE_BLOCKED',
        maxBookableMembers: 0
      };
    }

    const overlappingResourceBooking = confirmedBookings.find(
      (b) =>
        b.resourceId.toString() === resourceIdStr &&
        intervalsOverlap(slot.startAt, slot.endAt, b.startAt, b.endAt)
    );

    if (overlappingResourceBooking) {
      return {
        ...baseSlot,
        status: 'BOOKED',
        reason: 'RESOURCE_BOOKED',
        maxBookableMembers: 0
      };
    }

    if (remainingVenueCapacity <= 0) {
      return {
        ...baseSlot,
        status: 'UNAVAILABLE',
        reason: 'CAPACITY_FULL',
        maxBookableMembers: 0
      };
    }

    const maxBookableMembers = Math.min(
      Number(resource.maxMembersPerBooking),
      remainingVenueCapacity
    );

    return {
      ...baseSlot,
      status: 'AVAILABLE',
      reason: null,
      maxBookableMembers
    };
  });

  const maxConsecutive = Number(settings.maxConsecutiveSlots) || 1;
  const enrichedSlots = evaluatedSlots.map((slot, idx) => {
    if (slot.status !== 'AVAILABLE') {
      return {
        ...slot,
        maxConsecutiveHours: 0,
        durationOptions: []
      };
    }

    const durationOptions = [];
    let minMembersAcrossWindow = slot.maxBookableMembers;

    for (let step = 0; step < maxConsecutive; step += 1) {
      const candidate = evaluatedSlots[idx + step];
      if (!candidate || candidate.status !== 'AVAILABLE') break;

      minMembersAcrossWindow = Math.min(
        minMembersAcrossWindow,
        candidate.maxBookableMembers
      );

      durationOptions.push({
        hours: step + 1,
        durationMinutes: (step + 1) * slot.durationMinutes,
        endTime: candidate.endTime,
        endAt: candidate.endAt,
        maxBookableMembers: minMembersAcrossWindow
      });
    }

    return {
      ...slot,
      maxConsecutiveHours: durationOptions.length,
      durationOptions
    };
  });

  return {
    date: dateStr,
    resourceCode: resource.code,
    resourceName: resource.name,
    timezone: settings.timezone,
    isClosed,
    slotDurationMinutes: settings.slotDurationMinutes,
    maxConsecutiveSlots: maxConsecutive,
    maxVenueCapacity: settings.maxVenueCapacity,
    maxMembersPerBooking: resource.maxMembersPerBooking,
    slots: enrichedSlots
  };
}

export function validateBookingInterval({
  resource,
  settings,
  startAt,
  endAt,
  memberCount,
  existingBookings,
  activeBlocks,
  now = new Date(),
  bypassCutoff = false,
  excludeBookingId = null
}) {
  if (!resource || !resource.isActive) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      'The selected gaming system is not available.'
    );
  }

  if (
    !Number.isInteger(memberCount) ||
    memberCount < 1 ||
    memberCount > Number(resource.maxMembersPerBooking)
  ) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      `Member count for ${resource.name} must be between 1 and ${resource.maxMembersPerBooking}.`
    );
  }

  const startMs = startAt.getTime();
  const endMs = endAt.getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid booking time interval.'
    );
  }

  const durationMinutes = Math.round((endMs - startMs) / 60_000);
  const startDt = DateTime.fromJSDate(startAt, { zone: settings.timezone });
  const dateStr = startDt.toISODate();

  if (!bypassCutoff) {
    const dayDiff = getDayDifferenceFromToday(dateStr, settings.timezone, now);
    if (dayDiff < 0) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Cannot book a slot in the past.'
      );
    }
    if (dayDiff >= settings.maxAdvanceBookingDays) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        `Bookings are only open up to ${settings.maxAdvanceBookingDays} days in advance.`
      );
    }
  }

  const bounds = getOperatingBoundsForDate(dateStr, settings);
  if (bounds.isClosed) {
    throw new AppError(
      409,
      ERROR_CODES.SLOT_UNAVAILABLE,
      `Gaming Zone is closed on ${dateStr}.`
    );
  }

  if (startMs < bounds.openingUtc.getTime() || endMs > bounds.closingUtc.getTime()) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      `Booking must be within operating hours (${settings.openingTime}–${settings.closingTime}).`
    );
  }

  if (!bypassCutoff) {
    const slotDuration = Number(settings.slotDurationMinutes);
    const maxDuration = slotDuration * Number(settings.maxConsecutiveSlots);

    if (
      durationMinutes < slotDuration ||
      durationMinutes > maxDuration ||
      durationMinutes % slotDuration !== 0
    ) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        `Duration must be a multiple of ${slotDuration} minutes, up to ${settings.maxConsecutiveSlots} consecutive slots.`
      );
    }

    const offsetMinutes = Math.round(
      (startMs - bounds.openingUtc.getTime()) / 60_000
    );
    if (offsetMinutes % slotDuration !== 0) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        `Bookings must start on valid ${slotDuration}-minute slot boundaries.`
      );
    }

    const nowMs = now.getTime();
    if (startMs <= nowMs) {
      throw new AppError(
        409,
        ERROR_CODES.SLOT_UNAVAILABLE,
        'This slot time has already passed.'
      );
    }

    const cutoffMs = (Number(settings.bookingCutoffMinutes) || 0) * 60_000;
    if (startMs - nowMs < cutoffMs) {
      throw new AppError(
        409,
        ERROR_CODES.SLOT_UNAVAILABLE,
        `Bookings close ${settings.bookingCutoffMinutes} minutes before slot start.`
      );
    }
  }

  const resourceIdStr = resource._id.toString();
  const excludeIdStr = excludeBookingId ? excludeBookingId.toString() : null;

  const overlappingBlock = (activeBlocks || []).find(
    (blk) =>
      blk.isActive !== false &&
      intervalsOverlap(startAt, endAt, blk.startAt, blk.endAt) &&
      (blk.scope === 'VENUE' ||
        (blk.resourceId && blk.resourceId.toString() === resourceIdStr))
  );

  if (overlappingBlock) {
    throw new AppError(
      409,
      ERROR_CODES.SLOT_UNAVAILABLE,
      'This slot is currently unavailable due to a scheduled block.'
    );
  }

  const relevantBookings = (existingBookings || []).filter(
    (b) =>
      b.status === 'CONFIRMED' &&
      (!excludeIdStr || b._id.toString() !== excludeIdStr)
  );

  const resourceConflict = relevantBookings.find(
    (b) =>
      b.resourceId.toString() === resourceIdStr &&
      intervalsOverlap(startAt, endAt, b.startAt, b.endAt)
  );

  if (resourceConflict) {
    throw new AppError(
      409,
      ERROR_CODES.SLOT_UNAVAILABLE,
      'This slot is no longer available. Please choose another.'
    );
  }

  const { maxOccupancy } = calculateMaxConcurrentOccupancy(
    startAt,
    endAt,
    relevantBookings
  );

  if (maxOccupancy + memberCount > Number(settings.maxVenueCapacity)) {
    const remaining = Math.max(
      0,
      Number(settings.maxVenueCapacity) - maxOccupancy
    );
    throw new AppError(
      409,
      ERROR_CODES.CAPACITY_EXCEEDED,
      remaining > 0
        ? `Only ${remaining} spot(s) remaining in the venue during ${formatLocalTime(startAt, settings.timezone)}–${formatLocalTime(endAt, settings.timezone)}.`
        : 'The venue does not have enough remaining capacity for this group.'
    );
  }

  return {
    durationMinutes,
    maxOccupancyBefore: maxOccupancy,
    remainingVenueCapacityAfter:
      Number(settings.maxVenueCapacity) - (maxOccupancy + memberCount)
  };
}
