import pino from 'pino';

const isTest = process.env.NODE_ENV === 'test';
const level = process.env.LOG_LEVEL || (isTest ? 'silent' : 'info');

export const logger = pino({
  level,
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      'req.headers["x-csrf-token"]',
      '*.password',
      '*.passwordHash',
      '*.newPassword',
      '*.currentPassword',
      '*.token',
      '*.ADMIN_SESSION_SECRET',
      '*.MONGODB_URI',
      '*.MONGODB_TEST_URI',
      '*.phone',
      '*.normalizedPhone'
    ],
    censor: '[REDACTED]'
  }
});
