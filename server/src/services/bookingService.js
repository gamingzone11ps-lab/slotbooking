import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { BookingGuard } from '../models/BookingGuard.js';
import { Resource } from '../models/Resource.js';
import { ResourceBlock } from '../models/ResourceBlock.js';
import { VenueSettings } from '../models/VenueSettings.js';
import { AppError, ERROR_CODES } from '../utils/AppError.js';
import { generateBookingReference } from '../utils/bookingReference.js';
import { normalizeIndianPhone } from '../utils/phone.js';
import {
  formatLocalDate,
  formatLocalTime,
  getAffectedLocalDates,
  getLocalDayInfo,
  parseLocalDateTime
} from '../utils/timezone.js';
import {
  getResourceAvailability,
  validateBookingInterval
} from './availabilityService.js';
import { calculateBookingPrice } from './pricingService.js';

function isRetryableTransactionError(err) {
  if (!err) return false;
  if (typeof err.hasErrorLabel === 'function') {
    if (
      err.hasErrorLabel('TransientTransactionError') ||
      err.hasErrorLabel('UnknownTransactionCommitResult')
    ) {
      return true;
    }
  }
  const labels = err.errorLabels || err.errorLabelSet;
  if (labels && (labels.has?.('TransientTransactionError') || labels.includes?.('TransientTransactionError'))) {
    return true;
  }
  return err.code === 112 || err.code === 11000;
}

export async function runWithTransactionRetry(work, { maxRetries = 6 } = {}) {
  let attempt = 0;

  while (true) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      if (isRetryableTransactionError(err) && attempt < maxRetries) {
        attempt += 1;
        const backoffMs = 15 + Math.floor(Math.random() * 35) * attempt;
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        continue;
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }
}

export async function acquireVenueDateGuardsForDates(localDates, session) {
  const guardKeys = Array.from(new Set(localDates))
    .map((d) => `venue:${d}`)
    .sort();

  const guards = [];
  for (const key of guardKeys) {
    const doc = await BookingGuard.findOneAndUpdate(
      { _id: key },
      { $inc: { version: 1 } },
      { upsert: true, new: true, session }
    );
    guards.push(doc);
  }
  return guards;
}

export async function acquireVenueDateGuards(startAt, endAt, timezone, session) {
  const localDates = getAffectedLocalDates(startAt, endAt, timezone);
  return acquireVenueDateGuardsForDates(localDates, session);
}

export async function loadSettingsAndActiveResources(session = null) {
  const settingsQuery = VenueSettings.findOne({ singletonKey: 'ACTIVE_SETTINGS' });
  const resourcesQuery = Resource.find({ isActive: true }).sort({ sortOrder: 1 });

  if (session) {
    settingsQuery.session(session);
    resourcesQuery.session(session);
  }

  const [settings, resources] = await Promise.all([
    settingsQuery.lean(),
    resourcesQuery.lean()
  ]);

  if (!settings) {
    throw new AppError(
      500,
      ERROR_CODES.INTERNAL_ERROR,
      'Venue settings are not initialized.'
    );
  }

  return { settings, resources };
}

export async function getPublicConfig() {
  const { settings } = await loadSettingsAndActiveResources();

  return {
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
    pricing: settings.pricing
  };
}

export async function getPublicResources() {
  const { resources } = await loadSettingsAndActiveResources();

  return resources.map((r) => ({
    code: r.code,
    name: r.name,
    description: r.description,
    gameList: r.gameList,
    maxMembersPerBooking: r.maxMembersPerBooking,
    sortOrder: r.sortOrder
  }));
}

export async function getAvailabilityForDate({
  date,
  resourceCode,
  now = new Date()
}) {
  const { settings, resources } = await loadSettingsAndActiveResources();
  const normalizedCode = String(resourceCode || '').toUpperCase();
  const resource = resources.find((r) => r.code === normalizedCode);

  if (!resource) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      `Gaming system "${normalizedCode}" was not found.`
    );
  }

  const { dayStartUtc, dayEndUtc } = getLocalDayInfo(date, settings.timezone);

  const [bookings, blocks] = await Promise.all([
    Booking.find({
      status: 'CONFIRMED',
      startAt: { $lt: dayEndUtc },
      endAt: { $gt: dayStartUtc }
    })
      .select('resourceId startAt endAt memberCount status')
      .lean(),
    ResourceBlock.find({
      isActive: true,
      startAt: { $lt: dayEndUtc },
      endAt: { $gt: dayStartUtc }
    })
      .select('resourceId scope startAt endAt isActive')
      .lean()
  ]);

  return getResourceAvailability({
    dateStr: date,
    resource,
    settings,
    bookings,
    blocks,
    now
  });
}

export function formatCustomerBookingResponse(booking, settings) {
  return {
    bookingReference: booking.bookingReference,
    resourceCode: booking.resourceCode,
    date: formatLocalDate(booking.startAt, settings.timezone),
    startTime: formatLocalTime(booking.startAt, settings.timezone),
    endTime: formatLocalTime(booking.endAt, settings.timezone),
    startAt: booking.startAt.toISOString(),
    endAt: booking.endAt.toISOString(),
    durationMinutes: booking.durationMinutes,
    memberCount: booking.memberCount,
    selectedGame: booking.selectedGame,
    pricing: booking.pricingSnapshot,
    status: booking.status,
    customer: {
      name: booking.customer.name,
      phone: booking.customer.normalizedPhone
    },
    notes: booking.notes,
    shop: {
      name: settings.shopName,
      contact: settings.shopContact,
      address: settings.shopAddress || '',
      timezone: settings.timezone
    },
    createdAt: booking.createdAt
  };
}

export async function createCustomerBooking(input, { now = new Date() } = {}) {
  const existingByKey = await Booking.findOne({
    idempotencyKey: input.idempotencyKey
  }).lean();

  if (existingByKey) {
    const { settings } = await loadSettingsAndActiveResources();
    return {
      deduplicated: true,
      booking: formatCustomerBookingResponse(existingByKey, settings)
    };
  }

  const phoneInfo = normalizeIndianPhone(input.customer.phone);
  const normalizedCode = String(input.resourceCode || '').toUpperCase();

  return runWithTransactionRetry(async (session) => {
    const { settings, resources } = await loadSettingsAndActiveResources(session);

    const existingInTx = await Booking.findOne({
      idempotencyKey: input.idempotencyKey
    })
      .session(session)
      .lean();

    if (existingInTx) {
      return {
        deduplicated: true,
        booking: formatCustomerBookingResponse(existingInTx, settings)
      };
    }

    const resource = resources.find((r) => r.code === normalizedCode);
    if (!resource) {
      throw new AppError(
        404,
        ERROR_CODES.NOT_FOUND,
        `Gaming system "${normalizedCode}" was not found.`
      );
    }

    let selectedGame =
      typeof input.selectedGame === 'string' && input.selectedGame.trim().length > 0
        ? input.selectedGame.trim()
        : null;

    if (normalizedCode !== 'MULTI_GAME') {
      selectedGame = null;
    } else if (
      selectedGame &&
      resource.gameList.length > 0 &&
      !resource.gameList.includes(selectedGame)
    ) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Selected game is not in the configured Multi-Game PS list.'
      );
    }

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
      now,
      bypassCutoff: false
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
          idempotencyKey: input.idempotencyKey,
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
          source: 'CUSTOMER',
          notes: (input.notes || '').trim()
        }
      ],
      { session }
    );

    return {
      deduplicated: false,
      booking: formatCustomerBookingResponse(created, settings)
    };
  });
}
