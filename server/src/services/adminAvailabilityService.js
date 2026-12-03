import mongoose from 'mongoose';
import { DateTime } from 'luxon';
import { Booking } from '../models/Booking.js';
import { Resource } from '../models/Resource.js';
import { ResourceBlock } from '../models/ResourceBlock.js';
import { VenueSettings } from '../models/VenueSettings.js';
import { AppError, ERROR_CODES } from '../utils/AppError.js';
import {
  formatLocalDate,
  formatLocalTime,
  getLocalDayInfo,
  parseLocalDateTime
} from '../utils/timezone.js';
import {
  calculateMaxConcurrentOccupancy,
  generateDailySlots,
  intervalsOverlap
} from './availabilityService.js';
import { formatAdminBooking } from './adminBookingService.js';
import {
  acquireVenueDateGuards,
  loadSettingsAndActiveResources,
  runWithTransactionRetry
} from './bookingService.js';
import { recordAuditLog } from './auditService.js';

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatBlock(block, timezone) {
  return {
    id: block._id.toString(),
    scope: block.scope,
    resourceCode: block.resourceCode || null,
    date: formatLocalDate(block.startAt, timezone),
    startTime: formatLocalTime(block.startAt, timezone),
    endTime: formatLocalTime(block.endAt, timezone),
    startAt:
      block.startAt instanceof Date
        ? block.startAt.toISOString()
        : block.startAt,
    endAt:
      block.endAt instanceof Date ? block.endAt.toISOString() : block.endAt,
    reason: block.reason || '',
    isActive: block.isActive,
    createdAt: block.createdAt
  };
}

export async function listAdminBlocks({ activeOnly = true } = {}) {
  const { settings } = await loadSettingsAndActiveResources();
  const filter = activeOnly ? { isActive: true } : {};

  const blocks = await ResourceBlock.find(filter)
    .sort({ startAt: 1, createdAt: -1 })
    .limit(100)
    .lean();

  return {
    blocks: blocks.map((b) => formatBlock(b, settings.timezone))
  };
}

export async function createAdminBlock(input, adminUser, requestId = '') {
  return runWithTransactionRetry(async (session) => {
    const { settings, resources } = await loadSettingsAndActiveResources(session);
    const scope = String(input.scope || 'RESOURCE').toUpperCase();

    let resource = null;
    if (scope === 'RESOURCE') {
      const normalizedCode = String(input.resourceCode || '').toUpperCase();
      resource = resources.find((r) => r.code === normalizedCode);
      if (!resource) {
        throw new AppError(
          404,
          ERROR_CODES.NOT_FOUND,
          `Gaming system "${normalizedCode}" was not found.`
        );
      }
    }

    const { utcDate: startAt } = parseLocalDateTime(
      input.date,
      input.startTime,
      settings.timezone
    );
    const { utcDate: endAt } = parseLocalDateTime(
      input.date,
      input.endTime,
      settings.timezone
    );

    if (endAt <= startAt) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Block end time must be after start time.'
      );
    }

    await acquireVenueDateGuards(startAt, endAt, settings.timezone, session);

    const conflictFilter = {
      status: 'CONFIRMED',
      startAt: { $lt: endAt },
      endAt: { $gt: startAt }
    };
    if (scope === 'RESOURCE' && resource) {
      conflictFilter.resourceId = resource._id;
    }

    const existingBooking = await Booking.findOne(conflictFilter)
      .session(session)
      .lean();

    if (existingBooking) {
      throw new AppError(
        409,
        ERROR_CODES.BOOKING_CONFLICT,
        `Cannot block this interval: confirmed booking ${existingBooking.bookingReference} overlaps it. Cancel or reschedule it first.`
      );
    }

    const [created] = await ResourceBlock.create(
      [
        {
          scope,
          resourceId: resource ? resource._id : null,
          resourceCode: resource ? resource.code : null,
          startAt,
          endAt,
          reason: (input.reason || '').trim(),
          createdByAdminId: adminUser._id,
          isActive: true
        }
      ],
      { session }
    );

    await recordAuditLog({
      adminUser,
      action: 'BLOCK_CREATED',
      entityType: 'BLOCK',
      entityId: created._id.toString(),
      before: null,
      after: {
        scope: created.scope,
        resourceCode: created.resourceCode,
        startAt: created.startAt.toISOString(),
        endAt: created.endAt.toISOString(),
        reason: created.reason
      },
      reason: created.reason,
      requestId,
      session
    });

    return formatBlock(created, settings.timezone);
  });
}

export async function removeAdminBlock(blockId, adminUser, requestId = '') {
  if (!mongoose.Types.ObjectId.isValid(blockId)) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Block was not found.');
  }

  return runWithTransactionRetry(async (session) => {
    const [{ settings }, block] = await Promise.all([
      loadSettingsAndActiveResources(session),
      ResourceBlock.findById(blockId).session(session)
    ]);

    if (!block) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Block was not found.');
    }

    if (!block.isActive) {
      throw new AppError(
        409,
        ERROR_CODES.BOOKING_CONFLICT,
        'This block has already been removed.'
      );
    }

    block.isActive = false;
    await block.save({ session });

    await recordAuditLog({
      adminUser,
      action: 'BLOCK_REMOVED',
      entityType: 'BLOCK',
      entityId: block._id.toString(),
      before: {
        scope: block.scope,
        resourceCode: block.resourceCode,
        startAt: block.startAt.toISOString(),
        endAt: block.endAt.toISOString(),
        isActive: true
      },
      after: { isActive: false },
      reason: block.reason || 'Unblocked by admin',
      requestId,
      session
    });

    return formatBlock(block, settings.timezone);
  });
}

export async function getAdminCalendarForDate(date) {
  const { settings, resources } = await loadSettingsAndActiveResources();
  const { dayStartUtc, dayEndUtc } = getLocalDayInfo(date, settings.timezone);
  const { isClosed, slots } = generateDailySlots(date, settings);

  const [bookings, blocks] = await Promise.all([
    Booking.find({
      status: 'CONFIRMED',
      startAt: { $lt: dayEndUtc },
      endAt: { $gt: dayStartUtc }
    })
      .sort({ startAt: 1 })
      .lean(),
    ResourceBlock.find({
      isActive: true,
      startAt: { $lt: dayEndUtc },
      endAt: { $gt: dayStartUtc }
    })
      .sort({ startAt: 1 })
      .lean()
  ]);

  const timeline = slots.map((slot) => {
    const { maxOccupancy } = calculateMaxConcurrentOccupancy(
      slot.startAt,
      slot.endAt,
      bookings
    );

    const lanes = {};
    for (const resource of resources) {
      const resIdStr = resource._id.toString();
      const matchingBooking = bookings.find(
        (b) =>
          b.resourceId.toString() === resIdStr &&
          intervalsOverlap(slot.startAt, slot.endAt, b.startAt, b.endAt)
      );
      const matchingBlock = blocks.find(
        (blk) =>
          intervalsOverlap(slot.startAt, slot.endAt, blk.startAt, blk.endAt) &&
          (blk.scope === 'VENUE' ||
            (blk.resourceId && blk.resourceId.toString() === resIdStr))
      );

      if (matchingBooking) {
        lanes[resource.code] = {
          status: 'BOOKED',
          booking: formatAdminBooking(matchingBooking, settings),
          block: null
        };
      } else if (matchingBlock) {
        lanes[resource.code] = {
          status: 'BLOCKED',
          booking: null,
          block: formatBlock(matchingBlock, settings.timezone)
        };
      } else {
        lanes[resource.code] = {
          status: 'AVAILABLE',
          booking: null,
          block: null
        };
      }
    }

    return {
      startTime: slot.startTime,
      endTime: slot.endTime,
      venueOccupancy: maxOccupancy,
      maxVenueCapacity: settings.maxVenueCapacity,
      remainingVenueCapacity: Math.max(
        0,
        settings.maxVenueCapacity - maxOccupancy
      ),
      lanes
    };
  });

  return {
    date,
    timezone: settings.timezone,
    isClosed,
    maxVenueCapacity: settings.maxVenueCapacity,
    resources: resources.map((r) => ({
      code: r.code,
      name: r.name,
      maxMembersPerBooking: r.maxMembersPerBooking
    })),
    timeline,
    bookings: bookings.map((b) => formatAdminBooking(b, settings)),
    blocks: blocks.map((blk) => formatBlock(blk, settings.timezone))
  };
}

function formatAdminSettingsPayload(settings, resources) {
  return {
    settings: {
      shopName: settings.shopName,
      shopContact: settings.shopContact,
      shopAddress: settings.shopAddress || '',
      timezone: settings.timezone,
      openingTime: settings.openingTime,
      closingTime: settings.closingTime,
      operatingDays: settings.operatingDays,
      closedDates: settings.closedDates,
      slotDurationMinutes: settings.slotDurationMinutes,
      maxConsecutiveSlots: settings.maxConsecutiveSlots,
      maxVenueCapacity: settings.maxVenueCapacity,
      maxAdvanceBookingDays: settings.maxAdvanceBookingDays,
      bookingCutoffMinutes: settings.bookingCutoffMinutes,
      pricing: settings.pricing,
      updatedAt: settings.updatedAt
    },
    resources: resources.map((r) => ({
      code: r.code,
      name: r.name,
      description: r.description,
      gameList: r.gameList,
      maxMembersPerBooking: r.maxMembersPerBooking,
      isActive: r.isActive,
      sortOrder: r.sortOrder
    }))
  };
}

export async function getAdminSettingsAndResources() {
  const settings = await VenueSettings.findOne({
    singletonKey: 'ACTIVE_SETTINGS'
  }).lean();
  const resources = await Resource.find({}).sort({ sortOrder: 1 }).lean();

  if (!settings) {
    throw new AppError(
      500,
      ERROR_CODES.INTERNAL_ERROR,
      'Venue settings are not initialized.'
    );
  }

  return formatAdminSettingsPayload(settings, resources);
}

function detectFutureBookingWarnings(futureBookings, nextSettings) {
  const warnings = [];
  const openMins = timeToMinutes(nextSettings.openingTime);
  const closeMins = timeToMinutes(nextSettings.closingTime);

  for (const booking of futureBookings) {
    const startDt = DateTime.fromJSDate(booking.startAt, {
      zone: nextSettings.timezone
    });
    const endDt = DateTime.fromJSDate(booking.endAt, {
      zone: nextSettings.timezone
    });
    const dateStr = startDt.toISODate();
    const dayOfWeek = startDt.weekday % 7;

    const reasons = [];

    if (
      !nextSettings.operatingDays.includes(dayOfWeek) ||
      nextSettings.closedDates.includes(dateStr)
    ) {
      reasons.push(`falls on a closed day/date (${dateStr})`);
    }

    const startMins = startDt.hour * 60 + startDt.minute;
    const endMins =
      endDt.toISODate() !== dateStr
        ? 24 * 60 + endDt.hour * 60 + endDt.minute
        : endDt.hour * 60 + endDt.minute;

    if (startMins < openMins || endMins > closeMins) {
      reasons.push(
        `falls outside new operating hours (${nextSettings.openingTime}–${nextSettings.closingTime})`
      );
    }

    const { maxOccupancy } = calculateMaxConcurrentOccupancy(
      booking.startAt,
      booking.endAt,
      futureBookings
    );
    if (maxOccupancy > nextSettings.maxVenueCapacity) {
      reasons.push(
        `concurrent occupancy (${maxOccupancy}) exceeds new capacity (${nextSettings.maxVenueCapacity})`
      );
    }

    if (reasons.length > 0) {
      warnings.push({
        bookingReference: booking.bookingReference,
        date: dateStr,
        startTime: startDt.toFormat('HH:mm'),
        endTime: endDt.toFormat('HH:mm'),
        issue: reasons.join('; ')
      });
    }
  }

  return warnings;
}

export async function updateAdminSettings(patch, adminUser, requestId = '') {
  return runWithTransactionRetry(async (session) => {
    const settingsDoc = await VenueSettings.findOne({
      singletonKey: 'ACTIVE_SETTINGS'
    }).session(session);

    if (!settingsDoc) {
      throw new AppError(
        500,
        ERROR_CODES.INTERNAL_ERROR,
        'Venue settings are not initialized.'
      );
    }

    const beforeSnapshot = {
      shopName: settingsDoc.shopName,
      shopContact: settingsDoc.shopContact,
      openingTime: settingsDoc.openingTime,
      closingTime: settingsDoc.closingTime,
      operatingDays: settingsDoc.operatingDays,
      closedDates: settingsDoc.closedDates,
      slotDurationMinutes: settingsDoc.slotDurationMinutes,
      maxConsecutiveSlots: settingsDoc.maxConsecutiveSlots,
      maxVenueCapacity: settingsDoc.maxVenueCapacity,
      maxAdvanceBookingDays: settingsDoc.maxAdvanceBookingDays,
      bookingCutoffMinutes: settingsDoc.bookingCutoffMinutes,
      pricing: settingsDoc.pricing
    };

    const nextOpening = patch.openingTime ?? settingsDoc.openingTime;
    const nextClosing = patch.closingTime ?? settingsDoc.closingTime;
    if (timeToMinutes(nextClosing) <= timeToMinutes(nextOpening)) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Closing time must be later than opening time.'
      );
    }

    if (patch.shopName !== undefined) settingsDoc.shopName = patch.shopName.trim();
    if (patch.shopContact !== undefined)
      settingsDoc.shopContact = patch.shopContact.trim();
    if (patch.shopAddress !== undefined)
      settingsDoc.shopAddress = patch.shopAddress.trim();
    if (patch.openingTime !== undefined) settingsDoc.openingTime = nextOpening;
    if (patch.closingTime !== undefined) settingsDoc.closingTime = nextClosing;
    if (patch.operatingDays !== undefined) {
      settingsDoc.operatingDays = Array.from(new Set(patch.operatingDays)).sort();
    }
    if (patch.closedDates !== undefined) {
      settingsDoc.closedDates = Array.from(new Set(patch.closedDates)).sort();
    }
    if (patch.slotDurationMinutes !== undefined) {
      settingsDoc.slotDurationMinutes = patch.slotDurationMinutes;
    }
    if (patch.maxConsecutiveSlots !== undefined) {
      settingsDoc.maxConsecutiveSlots = patch.maxConsecutiveSlots;
    }
    if (patch.maxVenueCapacity !== undefined) {
      settingsDoc.maxVenueCapacity = patch.maxVenueCapacity;
    }
    if (patch.maxAdvanceBookingDays !== undefined) {
      settingsDoc.maxAdvanceBookingDays = patch.maxAdvanceBookingDays;
    }
    if (patch.bookingCutoffMinutes !== undefined) {
      settingsDoc.bookingCutoffMinutes = patch.bookingCutoffMinutes;
    }
    if (patch.pricing?.GTA6) {
      settingsDoc.pricing.GTA6 = {
        basePricePerHour:
          patch.pricing.GTA6.basePricePerHour ??
          settingsDoc.pricing.GTA6.basePricePerHour,
        additionalPersonPricePerHour:
          patch.pricing.GTA6.additionalPersonPricePerHour ??
          settingsDoc.pricing.GTA6.additionalPersonPricePerHour
      };
    }
    if (patch.pricing?.MULTI_GAME) {
      settingsDoc.pricing.MULTI_GAME = {
        basePricePerHour:
          patch.pricing.MULTI_GAME.basePricePerHour ??
          settingsDoc.pricing.MULTI_GAME.basePricePerHour,
        additionalPersonPricePerHour:
          patch.pricing.MULTI_GAME.additionalPersonPricePerHour ??
          settingsDoc.pricing.MULTI_GAME.additionalPersonPricePerHour
      };
    }
    settingsDoc.updatedBy = adminUser._id;

    const futureConfirmed = await Booking.find({
      status: 'CONFIRMED',
      endAt: { $gt: new Date() }
    })
      .session(session)
      .lean();

    const warnings = detectFutureBookingWarnings(
      futureConfirmed,
      settingsDoc.toObject()
    );

    await settingsDoc.save({ session });

    const resources = await Resource.find({})
      .sort({ sortOrder: 1 })
      .session(session)
      .lean();

    const afterSnapshot = {
      shopName: settingsDoc.shopName,
      shopContact: settingsDoc.shopContact,
      openingTime: settingsDoc.openingTime,
      closingTime: settingsDoc.closingTime,
      operatingDays: settingsDoc.operatingDays,
      closedDates: settingsDoc.closedDates,
      slotDurationMinutes: settingsDoc.slotDurationMinutes,
      maxConsecutiveSlots: settingsDoc.maxConsecutiveSlots,
      maxVenueCapacity: settingsDoc.maxVenueCapacity,
      maxAdvanceBookingDays: settingsDoc.maxAdvanceBookingDays,
      bookingCutoffMinutes: settingsDoc.bookingCutoffMinutes,
      pricing: settingsDoc.pricing
    };

    await recordAuditLog({
      adminUser,
      action: 'SETTINGS_UPDATED',
      entityType: 'SETTINGS',
      entityId: settingsDoc._id.toString(),
      before: beforeSnapshot,
      after: afterSnapshot,
      reason:
        warnings.length > 0
          ? `Updated with ${warnings.length} future booking warning(s)`
          : 'Venue settings updated',
      requestId,
      session
    });

    return {
      ...formatAdminSettingsPayload(settingsDoc.toObject(), resources),
      warnings
    };
  });
}

export async function updateAdminResource(
  code,
  patch,
  adminUser,
  requestId = ''
) {
  const normalizedCode = String(code || '').toUpperCase();

  return runWithTransactionRetry(async (session) => {
    const [resource, settings] = await Promise.all([
      Resource.findOne({ code: normalizedCode }).session(session),
      VenueSettings.findOne({ singletonKey: 'ACTIVE_SETTINGS' })
        .session(session)
        .lean()
    ]);

    if (!resource) {
      throw new AppError(
        404,
        ERROR_CODES.NOT_FOUND,
        `Gaming system "${normalizedCode}" was not found.`
      );
    }

    const beforeSnapshot = {
      name: resource.name,
      description: resource.description,
      gameList: resource.gameList,
      maxMembersPerBooking: resource.maxMembersPerBooking,
      isActive: resource.isActive
    };

    if (patch.name !== undefined) resource.name = patch.name.trim();
    if (patch.description !== undefined)
      resource.description = patch.description.trim();
    if (patch.gameList !== undefined) {
      resource.gameList = Array.from(
        new Set(patch.gameList.map((g) => g.trim()).filter(Boolean))
      );
    }
    if (patch.maxMembersPerBooking !== undefined) {
      if (settings && patch.maxMembersPerBooking > settings.maxVenueCapacity) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          `Per-booking limit cannot exceed venue capacity (${settings.maxVenueCapacity}).`
        );
      }
      resource.maxMembersPerBooking = patch.maxMembersPerBooking;
    }
    if (patch.isActive !== undefined) resource.isActive = patch.isActive;

    await resource.save({ session });

    await recordAuditLog({
      adminUser,
      action: 'RESOURCE_UPDATED',
      entityType: 'RESOURCE',
      entityId: resource._id.toString(),
      before: beforeSnapshot,
      after: {
        name: resource.name,
        description: resource.description,
        gameList: resource.gameList,
        maxMembersPerBooking: resource.maxMembersPerBooking,
        isActive: resource.isActive
      },
      requestId,
      session
    });

    return {
      code: resource.code,
      name: resource.name,
      description: resource.description,
      gameList: resource.gameList,
      maxMembersPerBooking: resource.maxMembersPerBooking,
      isActive: resource.isActive,
      sortOrder: resource.sortOrder
    };
  });
}
