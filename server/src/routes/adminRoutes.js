import { Router } from 'express';
import { createAdminAuthController } from '../controllers/adminAuthController.js';
import {
  handleCancelBooking,
  handleCompleteBooking,
  handleCreateManualBooking,
  handleDashboardSummary,
  handleGetBookingById,
  handleListAuditLogs,
  handleListBookings,
  handleNoShowBooking,
  handleUpdateBooking
} from '../controllers/adminBookingController.js';
import {
  handleCreateBlock,
  handleGetCalendar,
  handleGetSettings,
  handleListBlocks,
  handleRemoveBlock,
  handleUpdateResource,
  handleUpdateSettings
} from '../controllers/adminAvailabilityController.js';
import { requireAdminAuth, requireCsrf } from '../middleware/adminAuth.js';
import { createAdminLoginLimiter } from '../middleware/rateLimiters.js';

export function createAdminRouter(env) {
  const router = Router();
  const authController = createAdminAuthController(env);
  const loginLimiter = createAdminLoginLimiter(env);
  const authGuard = requireAdminAuth(env);

  // Public auth entrypoints
  router.post('/auth/login', loginLimiter, authController.handleLogin);
  router.post('/auth/logout', requireCsrf, authController.handleLogout);

  // Protected admin routes
  router.use(authGuard, requireCsrf);

  router.get('/auth/me', authController.handleMe);
  router.post('/auth/change-password', authController.handleChangePassword);

  router.get('/dashboard/summary', handleDashboardSummary);

  router.get('/bookings', handleListBookings);
  router.get('/bookings/:id', handleGetBookingById);
  router.post('/bookings', handleCreateManualBooking);
  router.patch('/bookings/:id', handleUpdateBooking);
  router.post('/bookings/:id/cancel', handleCancelBooking);
  router.post('/bookings/:id/complete', handleCompleteBooking);
  router.post('/bookings/:id/no-show', handleNoShowBooking);

  router.get('/audit-logs', handleListAuditLogs);

  router.get('/blocks', handleListBlocks);
  router.post('/blocks', handleCreateBlock);
  router.delete('/blocks/:id', handleRemoveBlock);

  router.get('/calendar', handleGetCalendar);

  router.get('/settings', handleGetSettings);
  router.patch('/settings', handleUpdateSettings);
  router.patch('/resources/:code', handleUpdateResource);

  return router;
}
