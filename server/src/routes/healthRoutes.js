import { Router } from 'express';
import mongoose from 'mongoose';
import { sendSuccess } from '../utils/apiResponse.js';

export function createHealthRouter(env) {
  const router = Router();

  router.get('/health', (_req, res) => {
    const dbReadyState = mongoose.connection.readyState;
    const dbStatusMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting'
    };

    return sendSuccess(res, {
      status: dbReadyState === 1 ? 'ok' : 'degraded',
      service: 'gaming-zone-api',
      timezone: env.VENUE_TIMEZONE,
      database: dbStatusMap[dbReadyState] || 'unknown',
      timestamp: new Date().toISOString()
    });
  });

  return router;
}
