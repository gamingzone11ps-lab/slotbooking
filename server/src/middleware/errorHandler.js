import { ZodError } from 'zod';
import { logger } from '../config/logger.js';
import { AppError, ERROR_CODES } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req, res) {
  return sendError(
    res,
    404,
    ERROR_CODES.NOT_FOUND,
    `Route not found: ${req.method} ${req.originalUrl}`
  );
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message
    }));
    return sendError(
      res,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Please check the entered details.',
      details
    );
  }

  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return sendError(
      res,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid JSON request body.'
    );
  }

  if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    return sendError(
      res,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Please check the entered details.'
    );
  }

  if (err?.code === 11000) {
    return sendError(
      res,
      409,
      ERROR_CODES.BOOKING_CONFLICT,
      'This resource already exists or conflicts with an existing record.'
    );
  }

  logger.error(
    {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      errName: err?.name,
      errMessage: err?.message
    },
    'Unhandled server error'
  );

  return sendError(
    res,
    500,
    ERROR_CODES.INTERNAL_ERROR,
    'Something went wrong. Please try again.'
  );
}
