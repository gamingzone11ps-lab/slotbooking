import { sendSuccess } from '../utils/apiResponse.js';
import {
  createCustomerBooking,
  getAvailabilityForDate,
  getPublicConfig,
  getPublicResources
} from '../services/bookingService.js';
import {
  availabilityQuerySchema,
  createBookingSchema
} from '../validators/bookingValidators.js';

export async function handleGetPublicConfig(_req, res, next) {
  try {
    const config = await getPublicConfig();
    return sendSuccess(res, config);
  } catch (err) {
    return next(err);
  }
}

export async function handleGetResources(_req, res, next) {
  try {
    const resources = await getPublicResources();
    return sendSuccess(res, { resources });
  } catch (err) {
    return next(err);
  }
}

export async function handleGetAvailability(req, res, next) {
  try {
    const query = availabilityQuerySchema.parse(req.query);
    const availability = await getAvailabilityForDate({
      date: query.date,
      resourceCode: query.resourceCode
    });
    return sendSuccess(res, availability);
  } catch (err) {
    return next(err);
  }
}

export async function handleCreateBooking(req, res, next) {
  try {
    const body = createBookingSchema.parse(req.body);
    const result = await createCustomerBooking(body);

    return sendSuccess(
      res,
      {
        booking: result.booking,
        deduplicated: result.deduplicated
      },
      result.deduplicated
        ? 'Booking already confirmed.'
        : 'Booking confirmed successfully.',
      result.deduplicated ? 200 : 201
    );
  } catch (err) {
    return next(err);
  }
}
