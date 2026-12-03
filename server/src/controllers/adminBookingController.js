import { sendSuccess } from '../utils/apiResponse.js';
import {
  cancelAdminBooking,
  completeAdminBooking,
  createAdminManualBooking,
  getAdminBookingById,
  getDashboardSummary,
  listAdminBookings,
  markNoShowAdminBooking,
  updateAdminBooking
} from '../services/adminBookingService.js';
import { listAuditLogs } from '../services/auditService.js';
import {
  adminCreateBookingSchema,
  adminUpdateBookingSchema,
  auditLogsQuerySchema,
  cancelBookingSchema,
  listAdminBookingsQuerySchema
} from '../validators/adminValidators.js';

export async function handleDashboardSummary(_req, res, next) {
  try {
    const summary = await getDashboardSummary();
    return sendSuccess(res, summary);
  } catch (err) {
    return next(err);
  }
}

export async function handleListBookings(req, res, next) {
  try {
    const query = listAdminBookingsQuerySchema.parse(req.query);
    const result = await listAdminBookings(query);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

export async function handleGetBookingById(req, res, next) {
  try {
    const booking = await getAdminBookingById(req.params.id);
    return sendSuccess(res, { booking });
  } catch (err) {
    return next(err);
  }
}

export async function handleCreateManualBooking(req, res, next) {
  try {
    const body = adminCreateBookingSchema.parse(req.body);
    const booking = await createAdminManualBooking(
      body,
      req.adminUser,
      req.requestId
    );
    return sendSuccess(res, { booking }, 'Walk-in booking created.', 201);
  } catch (err) {
    return next(err);
  }
}

export async function handleUpdateBooking(req, res, next) {
  try {
    const patch = adminUpdateBookingSchema.parse(req.body);
    const booking = await updateAdminBooking(
      req.params.id,
      patch,
      req.adminUser,
      req.requestId
    );
    return sendSuccess(res, { booking }, 'Booking updated successfully.');
  } catch (err) {
    return next(err);
  }
}

export async function handleCancelBooking(req, res, next) {
  try {
    const body = cancelBookingSchema.parse(req.body);
    const booking = await cancelAdminBooking(
      req.params.id,
      body.reason,
      req.adminUser,
      req.requestId
    );
    return sendSuccess(res, { booking }, 'Booking cancelled.');
  } catch (err) {
    return next(err);
  }
}

export async function handleCompleteBooking(req, res, next) {
  try {
    const booking = await completeAdminBooking(
      req.params.id,
      req.adminUser,
      req.requestId
    );
    return sendSuccess(res, { booking }, 'Booking marked completed.');
  } catch (err) {
    return next(err);
  }
}

export async function handleNoShowBooking(req, res, next) {
  try {
    const booking = await markNoShowAdminBooking(
      req.params.id,
      req.adminUser,
      req.requestId
    );
    return sendSuccess(res, { booking }, 'Booking marked as no-show.');
  } catch (err) {
    return next(err);
  }
}

export async function handleListAuditLogs(req, res, next) {
  try {
    const query = auditLogsQuerySchema.parse(req.query);
    const result = await listAuditLogs(query);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}
