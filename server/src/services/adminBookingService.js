import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { ResourceBlock } from '../models/ResourceBlock.js';
import { AppError, ERROR_CODES } from '../utils/AppError.js';
import { generateBookingReference } from '../utils/bookingReference.js';
import { normalizeIndianPhone } from '../utils/phone.js';
import {
  formatLocalDate,
  formatLocalTime,
  getAffectedLocalDates,
  getLocalDayInfo,
  getVenueTodayDateStr,
  parseLocalDateTime
} from '../utils/timezone.js';
import {
  getResourceAvailability,
  validateBookingInterval
} from './availabilityService.js';
import {
  acquireVenueDateGuards,
  acquireVenueDateGuardsForDates,
  loadSettingsAndActiveResources,
  runWithTransactionRetry
} from './bookingService.js';
import { calculateBookingPrice } from './pricingService.js';
import { recordAuditLog, sanitizeBookingForAudit } from './auditService.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertValidObjectId(id, label = 'booking') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      `The requested ${label} was not found.`
    );
  }
}

export function formatAdminBooking(booking, settings) {
  return {
    id: booking._id.toString(),
    bookingReference: booking.bookingReference,
    resourceCode: booking.resourceCode,
    date: formatLocalDate(booking.startAt, settings.timezone),
    startTime: formatLocalTime(booking.startAt, settings.timezone),
    endTime: formatLocalTime(booking.endAt, settings.timezone),
    startAt:
      booking.startAt instanceof Date
        ? booking.startAt.toISOString()
        : booking.startAt,
    endAt:
      booking.endAt instanceof Date ? booking.endAt.toISOString() : booking.endAt,
    durationMinutes: booking.durationMinutes,
    memberCount: booking.memberCount,
    selectedGame: booking.selectedGame ?? null,
    pricingSnapshot: booking.pricingSnapshot,
    status: booking.status,
    source: booking.source,
    customer: {
      name: booking.customer.name,
      phone: booking.customer.normalizedPhone
    },
    notes: booking.notes || '',
    cancellation: booking.cancellation?.cancelledAt
      ? {
          reason: booking.cancellation.reason,
          cancelledAt: booking.cancellation.cancelledAt,
          cancelledBy: booking.cancellation.cancelledBy?.toString() || null
        }
      : null,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt
  };
}

export async function getDashboardSummary({ now = new Date() } = {}) {
  const { settings, resources } = await loadSettingsAndActiveResources();
  const todayStr = getVenueTodayDateStr(settings.timezone, now);
  const { dayStartUtc, dayEndUtc } = getLocalDayInfo(todayStr, settings.timezone);

  const [todayBookings, upcomingDocs, todayBlocks] = await Promise.all([
    Booking.find({
      startAt: { $lt: dayEndUtc },
      endAt: { $gt: dayStartUtc }
    })
      .sort({ startAt: 1 })
      .lean(),
    Booking.find({
      status: 'CONFIRMED',
      endAt: { $gt: now }
    })
      .sort({ startAt: 1 })
      .limit(10)
      .lean(),
    ResourceBlock.find({
      isActive: true,
      startAt: { $lt: dayEndUtc },
      endAt: { $gt: dayStartUtc }
    }).lean()
  ]);

  const confirmedToday = todayBookings.filter((b) => b.status === 'CONFIRMED');
  const completedToday = todayBookings.filter((b) => b.status === 'COMPLETED');
  const cancelledToday = todayBookings.filter((b) => b.status === 'CANCELLED');
  const noShowToday = todayBookings.filter((b) => b.status === 'NO_SHOW');

  const activeNowBookings = confirmedToday.filter(
    (b) => b.startAt <= now && b.endAt > now
  );
  const currentOccupancy = activeNowBookings.reduce(
    (sum, b) => sum + b.memberCount,
    0
  );

  const currentlyOccupiedSystems = Array.from(
    new Set(activeNowBookings.map((b) => b.resourceCode))
  );

  const activeNowBlocks = todayBlocks.filter(
    (blk) => blk.startAt <= now && blk.endAt > now
  );

  const todayExpectedRevenue = [...confirmedToday, ...completedToday].reduce(
    (sum, b) => sum + (b.pricingSnapshot?.totalAmount || 0),
    0
  );

  const slotSummaryByResource = {};
  for (const resource of resources) {
    const avail = getResourceAvailability({
      dateStr: todayStr,
      resource,
      settings,
      bookings: confirmedToday,
      blocks: todayBlocks,
      now
    });

    slotSummaryByResource[resource.code] = {
      name: resource.name,
      available: avail.slots.filter((s) => s.status === 'AVAILABLE').length,
      booked: avail.slots.filter((s) => s.status === 'BOOKED').length,
      blocked: avail.slots.filter((s) => s.status === 'BLOCKED').length,
      unavailable: avail.slots.filter((s) => s.status === 'UNAVAILABLE').length,
      total: avail.slots.length
    };
  }

  return {
    todayDate: todayStr,
    timezone: settings.timezone,
    counts: {
      totalActiveToday: confirmedToday.length + completedToday.length,
      confirmedToday: confirmedToday.length,
      completedToday: completedToday.length,
      cancelledToday: cancelledToday.length,
      noShowToday: noShowToday.length
    },
    occupancy: {
      currentPeople: currentOccupancy,
      maxVenueCapacity: settings.maxVenueCapacity,
      remainingCapacity: Math.max(0, settings.maxVenueCapacity - currentOccupancy),
      occupiedSystems: currentlyOccupiedSystems,
      blockedNowCount: activeNowBlocks.length
    },
    revenue: {
      todayExpectedAmount: todayExpectedRevenue,
      currency: 'INR',
      label: 'Expected collection (payment collected at counter)'
    },
    slotsByResource: slotSummaryByResource,
    upcomingBookings: upcomingDocs.map((b) => formatAdminBooking(b, settings))
  };
}

export async function listAdminBookings({
  date,
  fromDate,
  toDate,
  resourceCode,
  status,
  search,
  page = 1,
  limit = 25
} = {}) {
  const { settings } = await loadSettingsAndActiveResources();
  const filter = {};

  if (date) {
    const { dayStartUtc, dayEndUtc } = getLocalDayInfo(date, settings.timezone);
    filter.startAt = { $lt: dayEndUtc };
    filter.endAt = { $gt: dayStartUtc };
  } else if (fromDate || toDate) {
    const startUtc = fromDate
      ? getLocalDayInfo(fromDate, settings.timezone).dayStartUtc
      : new Date(0);
    const endUtc = toDate
      ? getLocalDayInfo(toDate, settings.timezone).dayEndUtc
      : new Date('2100-01-01T00:00:00.000Z');
    filter.startAt = { $lt: endUtc };
    filter.endAt = { $gt: startUtc };
  }

  if (resourceCode) {
    filter.resourceCode = String(resourceCode).toUpperCase();
  }

  if (status) {
    filter.status = String(status).toUpperCase();
  }

  if (search && String(search).trim().length > 0) {
    const q = String(search).trim();
    const safeRegex = new RegExp(escapeRegex(q), 'i');
    const digitsOnly = q.replace(/\D/g, '');
    const orClauses = [
      { bookingReference: safeRegex },
      { 'customer.name': safeRegex },
      { 'customer.normalizedPhone': safeRegex }
    ];
    if (digitsOnly.length >= 4) {
      orClauses.push({
        'customer.normalizedPhone': new RegExp(escapeRegex(digitsOnly))
      });
    }
    filter.$or = orClauses;
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));

  const [docs, total] = await Promise.all([
    Booking.find(filter)
      .sort({ startAt: 1, createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    Booking.countDocuments(filter)
  ]);

  return {
    bookings: docs.map((b) => formatAdminBooking(b, settings)),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit))
    }
  };
}

export async function getAdminBookingById(bookingId) {
  assertValidObjectId(bookingId);
  const [{ settings }, booking] = await Promise.all([
    loadSettingsAndActiveResources(),
    Booking.findById(bookingId).lean()
  ]);

  if (!booking) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      'The requested booking was not found.'
    );
  }

  return formatAdminBooking(booking, settings);
}

export async function createAdminManualBooking(
  input,
  adminUser,
  requestId = ''
) {
  const phoneInfo = normalizeIndianPhone(input.customer.phone);
  const normalizedCode = String(input.resourceCode || '').toUpperCase();

  return runWithTransactionRetry(async (session) => {
    const { settings, resources } = await loadSettingsAndActiveResources(session);
    const resource = resources.find((r) => r.code === normalizedCode);

    if (!resource) {
      throw new AppError(
        404,
        ERROR_CODES.NOT_FOUND,
        `Gaming system "${normalizedCode}" was not found.`
      );
    }

    const selectedGame =
      normalizedCode === 'MULTI_GAME' &&
      typeof input.selectedGame === 'string' &&
      input.selectedGame.trim().length > 0
        ? input.selectedGame.trim()
        : null;

    const { utcDate: startAt } = parseLocalDateTime(
      input.date,
      input.startTime,
      settings.timezone
    );
    const endAt = new Date(startAt.getTime() + input.durationMinutes * 60_000);

    await acquireVenueDateGuards(startAt, endAt, settings.timezone, session);

    const [overlappingBookings, overlappingBlocks] = await Promise.all([
      Booking.find({
        status: 'CONFIRMED',
        startAt: { $lt: endAt },
        endAt: { $gt: startAt }
      })
        .select('_id resourceId startAt endAt memberCount status')
        .session(session)
        .lean(),
      ResourceBlock.find({
        isActive: true,
        startAt: { $lt: endAt },
        endAt: { $gt: startAt }
      })
        .select('_id resourceId scope startAt endAt isActive')
        .session(session)
        .lean()
    ]);

    validateBookingInterval({
      resource,
      settings,
      startAt,
      endAt,
      memberCount: input.memberCount,
      existingBookings: overlappingBookings,
      activeBlocks: overlappingBlocks,
      bypassCutoff: true
    });

    const pricingSnapshot = calculateBookingPrice({
      resourceCode: resource.code,
      memberCount: input.memberCount,
      durationMinutes: input.durationMinutes,
      settings
    });

    let bookingReference = generateBookingReference();
    for (let i = 0; i < 3; i += 1) {
      const clash = await Booking.exists({ bookingReference }).session(session);
      if (!clash) break;
      bookingReference = generateBookingReference();
    }

    const [created] = await Booking.create(
      [
        {
          bookingReference,
          customer: {
            name: input.customer.name.trim(),
            phone: phoneInfo.tenDigit,
            normalizedPhone: phoneInfo.normalized
          },
          resourceId: resource._id,
          resourceCode: resource.code,
          startAt,
          endAt,
          durationMinutes: input.durationMinutes,
          memberCount: input.memberCount,
          selectedGame,
          pricingSnapshot,
          status: 'CONFIRMED',
          source: 'ADMIN',
          notes: (input.notes || '').trim()
        }
      ],
      { session }
    );

    await recordAuditLog({
      adminUser,
      action: 'BOOKING_CREATED',
      entityType: 'BOOKING',
      entityId: created._id.toString(),
      before: null,
      after: sanitizeBookingForAudit(created),
      reason: 'Manual / walk-in booking',
      requestId,
      session
    });

    return formatAdminBooking(created, settings);
  });
}

export async function updateAdminBooking(
  bookingId,
  patch,
  adminUser,
  requestId = ''
) {
  assertValidObjectId(bookingId);

  return runWithTransactionRetry(async (session) => {
    const [{ settings, resources }, existing] = await Promise.all([
      loadSettingsAndActiveResources(session),
      Booking.findById(bookingId).session(session)
    ]);

    if (!existing) {
      throw new AppError(
        404,
        ERROR_CODES.NOT_FOUND,
        'The requested booking was not found.'
      );
    }

    if (existing.status !== 'CONFIRMED') {
      throw new AppError(
        409,
        ERROR_CODES.BOOKING_CONFLICT,
        `Cannot edit a booking with status ${existing.status}.`
      );
    }

    const beforeSnapshot = sanitizeBookingForAudit(existing.toObject());

    const nextCode = patch.resourceCode
      ? String(patch.resourceCode).toUpperCase()
      : existing.resourceCode;
    const resource = resources.find((r) => r.code === nextCode);
    if (!resource) {
      throw new AppError(
        404,
        ERROR_CODES.NOT_FOUND,
        `Gaming system "${nextCode}" was not found.`
      );
    }

    const nextDate = patch.date ?? formatLocalDate(existing.startAt, settings.timezone);
    const nextStartTime =
      patch.startTime ?? formatLocalTime(existing.startAt, settings.timezone);
    const nextDuration = patch.durationMinutes ?? existing.durationMinutes;
    const nextMemberCount = patch.memberCount ?? existing.memberCount;

    const { utcDate: newStartAt } = parseLocalDateTime(
      nextDate,
      nextStartTime,
      settings.timezone
    );
    const newEndAt = new Date(newStartAt.getTime() + nextDuration * 60_000);

    const affectedDates = [
      ...getAffectedLocalDates(existing.startAt, existing.endAt, settings.timezone),
      ...getAffectedLocalDates(newStartAt, newEndAt, settings.timezone)
    ];
    await acquireVenueDateGuardsForDates(affectedDates, session);

    const [overlappingBookings, overlappingBlocks] = await Promise.all([
      Booking.find({
        _id: { $ne: existing._id },
        status: 'CONFIRMED',
        startAt: { $lt: newEndAt },
        endAt: { $gt: newStartAt }
      })
        .select('_id resourceId startAt endAt memberCount status')
        .session(session)
        .lean(),
      ResourceBlock.find({
        isActive: true,
        startAt: { $lt: newEndAt },
        endAt: { $gt: newStartAt }
      })
        .select('_id resourceId scope startAt endAt isActive')
        .session(session)
        .lean()
    ]);

    validateBookingInterval({
      resource,
      settings,
      startAt: newStartAt,
      endAt: newEndAt,
      memberCount: nextMemberCount,
      existingBookings: overlappingBookings,
      activeBlocks: overlappingBlocks,
      bypassCutoff: true,
      excludeBookingId: existing._id
    });

    if (patch.customer?.name) {
      existing.customer.name = patch.customer.name.trim();
    }
    if (patch.customer?.phone) {
      const phoneInfo = normalizeIndianPhone(patch.customer.phone);
      existing.customer.phone = phoneInfo.tenDigit;
      existing.customer.normalizedPhone = phoneInfo.normalized;
    }

    existing.resourceId = resource._id;
    existing.resourceCode = resource.code;
    existing.startAt = newStartAt;
    existing.endAt = newEndAt;
    existing.durationMinutes = nextDuration;
    existing.memberCount = nextMemberCount;

    if (resource.code !== 'MULTI_GAME') {
      existing.selectedGame = null;
    } else if (patch.selectedGame !== undefined) {
      existing.selectedGame =
        patch.selectedGame && patch.selectedGame.trim().length > 0
          ? patch.selectedGame.trim()
          : null;
    }

    if (patch.notes !== undefined) {
      existing.notes = patch.notes.trim();
    }

    existing.pricingSnapshot = calculateBookingPrice({
      resourceCode: resource.code,
      memberCount: nextMemberCount,
      durationMinutes: nextDuration,
      settings
    });

    await existing.save({ session });

    await recordAuditLog({
      adminUser,
      action: 'BOOKING_UPDATED',
      entityType: 'BOOKING',
      entityId: existing._id.toString(),
      before: beforeSnapshot,
      after: sanitizeBookingForAudit(existing.toObject()),
      reason: patch.reason || 'Admin booking update',
      requestId,
      session
    });

    return formatAdminBooking(existing, settings);
  });
}

export async function cancelAdminBooking(
  bookingId,
  reason,
  adminUser,
  requestId = ''
) {
  assertValidObjectId(bookingId);

  return runWithTransactionRetry(async (session) => {
    const [{ settings }, booking] = await Promise.all([
      loadSettingsAndActiveResources(session),
      Booking.findById(bookingId).session(session)
    ]);

    if (!booking) {
      throw new AppError(
        404,
        ERROR_CODES.NOT_FOUND,
        'The requested booking was not found.'
      );
    }

    if (booking.status !== 'CONFIRMED') {
      throw new AppError(
        409,
        ERROR_CODES.BOOKING_CONFLICT,
        `Cannot cancel a booking with status ${booking.status}.`
      );
    }

    await acquireVenueDateGuards(
      booking.startAt,
      booking.endAt,
      settings.timezone,
      session
    );

    const beforeSnapshot = sanitizeBookingForAudit(booking.toObject());
    booking.status = 'CANCELLED';
    booking.cancellation = {
      reason: (reason || '').trim(),
      cancelledAt: new Date(),
      cancelledBy: adminUser._id
    };

    await booking.save({ session });

    await recordAuditLog({
      adminUser,
      action: 'BOOKING_CANCELLED',
      entityType: 'BOOKING',
      entityId: booking._id.toString(),
      before: beforeSnapshot,
      after: sanitizeBookingForAudit(booking.toObject()),
      reason: (reason || '').trim(),
      requestId,
      session
    });

    return formatAdminBooking(booking, settings);
  });
}

async function transitionBookingStatus(
  bookingId,
  targetStatus,
  auditAction,
  adminUser,
  requestId = ''
) {
  assertValidObjectId(bookingId);

  return runWithTransactionRetry(async (session) => {
    const [{ settings }, booking] = await Promise.all([
      loadSettingsAndActiveResources(session),
      Booking.findById(bookingId).session(session)
    ]);

    if (!booking) {
      throw new AppError(
        404,
        ERROR_CODES.NOT_FOUND,
        'The requested booking was not found.'
      );
    }

    if (booking.status !== 'CONFIRMED') {
      throw new AppError(
        409,
        ERROR_CODES.BOOKING_CONFLICT,
        `Cannot mark a ${booking.status} booking as ${targetStatus}.`
      );
    }

    const beforeSnapshot = sanitizeBookingForAudit(booking.toObject());
    booking.status = targetStatus;
    await booking.save({ session });

    await recordAuditLog({
      adminUser,
      action: auditAction,
      entityType: 'BOOKING',
      entityId: booking._id.toString(),
      before: beforeSnapshot,
      after: sanitizeBookingForAudit(booking.toObject()),
      requestId,
      session
    });

    return formatAdminBooking(booking, settings);
  });
}

export function completeAdminBooking(bookingId, adminUser, requestId = '') {
  return transitionBookingStatus(
    bookingId,
    'COMPLETED',
    'BOOKING_COMPLETED',
    adminUser,
    requestId
  );
}

export function markNoShowAdminBooking(bookingId, adminUser, requestId = '') {
  return transitionBookingStatus(
    bookingId,
    'NO_SHOW',
    'BOOKING_NO_SHOW',
    adminUser,
    requestId
  );
}
