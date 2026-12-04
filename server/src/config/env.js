import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { IANAZone } from 'luxon';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

export function extractMongoDatabaseName(uri) {
  if (!uri || typeof uri !== 'string') return '';
  try {
    const parsed = new URL(uri);
    const dbName = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    return dbName || '';
  } catch {
    return '';
  }
}

const booleanFromString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0' || normalized === '') return false;
    throw new Error(`Invalid boolean value: ${val}`);
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_ORIGIN: z
      .string()
      .min(1, 'CLIENT_ORIGIN is required')
      .default('http://localhost:5173'),
    MONGODB_URI: z.string().optional(),
    MONGODB_TEST_URI: z.string().optional(),
    VENUE_TIMEZONE: z
      .string()
      .default('Asia/Kolkata')
      .refine((tz) => IANAZone.isValidZone(tz), {
        message: 'VENUE_TIMEZONE must be a valid IANA timezone (e.g. Asia/Kolkata)'
      }),
    ADMIN_SESSION_SECRET: z
      .string()
      .min(32, 'ADMIN_SESSION_SECRET must be at least 32 characters long'),
    COOKIE_SECURE: booleanFromString.optional(),
    COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).optional(),
    BACKUP_DIR: z.string().default('./backups'),
    BACKUP_RETENTION_COUNT: z.coerce.number().int().min(1).max(365).default(14),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional()
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'test') {
      if (!data.MONGODB_TEST_URI) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_TEST_URI'],
          message: 'MONGODB_TEST_URI is required when NODE_ENV=test'
        });
        return;
      }
      const testDbName = extractMongoDatabaseName(data.MONGODB_TEST_URI);
      if (testDbName !== 'gamingzone_test') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_TEST_URI'],
          message: `Test database must be strictly named "gamingzone_test" (got "${testDbName || 'none'}")`
        });
      }
    } else {
      if (!data.MONGODB_URI) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI is required'
        });
        return;
      }
      const dbName = extractMongoDatabaseName(data.MONGODB_URI);
      if (dbName === 'gamingzone_test') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI must not point to the isolated gamingzone_test database'
        });
      }
    }
  });

export function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Environment validation failed: ${details}`);
  }

  const parsed = result.data;
  const cookieSecure =
    parsed.COOKIE_SECURE !== undefined
      ? parsed.COOKIE_SECURE
      : parsed.NODE_ENV === 'production';

  const cookieSameSite =
    parsed.COOKIE_SAMESITE ??
    (parsed.NODE_ENV === 'production' && cookieSecure ? 'none' : 'lax');

  if (cookieSameSite === 'none' && !cookieSecure) {
    throw new Error(
      'Environment validation failed: COOKIE_SECURE must be true when COOKIE_SAMESITE=none'
    );
  }

  const allowedOrigins = parsed.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    ...parsed,
    COOKIE_SECURE: cookieSecure,
    COOKIE_SAMESITE: cookieSameSite,
    ALLOWED_ORIGINS: allowedOrigins,
    ACTIVE_MONGODB_URI:
      parsed.NODE_ENV === 'test' ? parsed.MONGODB_TEST_URI : parsed.MONGODB_URI,
    SERVER_ROOT,
    RESOLVED_BACKUP_DIR: path.isAbsolute(parsed.BACKUP_DIR)
      ? parsed.BACKUP_DIR
      : path.resolve(SERVER_ROOT, parsed.BACKUP_DIR)
  };
}

let cachedEnv = null;

export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}
