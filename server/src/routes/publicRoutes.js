import { Router } from 'express';
import {
  handleCreateBooking,
  handleGetAvailability,
  handleGetPublicConfig,
  handleGetResources
} from '../controllers/publicController.js';
import {
  createPublicBookingLimiter,
  createPublicReadLimiter
} from '../middleware/rateLimiters.js';

export function createPublicRouter(env) {
  const router = Router();
  const readLimiter = createPublicReadLimiter(env);
  const bookingLimiter = createPublicBookingLimiter(env);

  router.get('/public/config', readLimiter, handleGetPublicConfig);
  router.get('/resources', readLimiter, handleGetResources);
  router.get('/availability', readLimiter, handleGetAvailability);
  router.post('/bookings', bookingLimiter, handleCreateBooking);

  return router;
}
