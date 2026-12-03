import rateLimit from 'express-rate-limit';
import { ERROR_CODES } from '../utils/AppError.js';

export function createPublicBookingLimiter(env) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: ERROR_CODES.TOO_MANY_REQUESTS,
          message: 'Too many attempts. Please try again shortly.'
        }
      });
    }
  });
}

export function createPublicReadLimiter(env) {
  return rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: ERROR_CODES.TOO_MANY_REQUESTS,
          message: 'Too many attempts. Please try again shortly.'
        }
      });
    }
  });
}

export function createAdminLoginLimiter(env) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: ERROR_CODES.TOO_MANY_REQUESTS,
          message: 'Too many login attempts. Please try again in 15 minutes.'
        }
      });
    }
  });
}
