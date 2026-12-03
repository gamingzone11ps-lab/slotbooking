import { z } from 'zod';

export const availabilityQuerySchema = z.object({
  date: z
    .string({ required_error: 'Date is required.' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.'),
  resourceCode: z
    .string({ required_error: 'Resource code is required.' })
    .trim()
    .toUpperCase()
    .refine((val) => val === 'GTA6' || val === 'MULTI_GAME', {
      message: 'Resource code must be GTA6 or MULTI_GAME.'
    })
});

export const createBookingSchema = z.object({
  idempotencyKey: z
    .string({ required_error: 'idempotencyKey is required.' })
    .trim()
    .min(8, 'idempotencyKey must be at least 8 characters.')
    .max(128, 'idempotencyKey must not exceed 128 characters.'),
  resourceCode: z
    .string({ required_error: 'Resource code is required.' })
    .trim()
    .toUpperCase()
    .refine((val) => val === 'GTA6' || val === 'MULTI_GAME', {
      message: 'Resource code must be GTA6 or MULTI_GAME.'
    }),
  date: z
    .string({ required_error: 'Date is required.' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.'),
  startTime: z
    .string({ required_error: 'Start time is required.' })
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Start time must be in HH:mm format.'),
  durationMinutes: z.coerce
    .number({ required_error: 'Duration is required.' })
    .int('Duration must be a whole number of minutes.')
    .min(15, 'Duration must be at least 15 minutes.')
    .max(720, 'Duration cannot exceed 720 minutes.'),
  customer: z.object({
    name: z
      .string({ required_error: 'Customer name is required.' })
      .trim()
      .min(2, 'Name must be at least 2 characters.')
      .max(80, 'Name cannot exceed 80 characters.'),
    phone: z
      .string({ required_error: 'Mobile number is required.' })
      .trim()
      .min(10, 'Please enter a valid 10-digit mobile number.')
      .max(20, 'Mobile number is too long.')
  }),
  memberCount: z.coerce
    .number({ required_error: 'Member count is required.' })
    .int('Member count must be a whole number.')
    .min(1, 'At least 1 member is required.')
    .max(20, 'Member count exceeds allowed maximum.'),
  selectedGame: z
    .string()
    .trim()
    .max(100, 'Selected game name is too long.')
    .nullable()
    .optional(),
  notes: z
    .string()
    .trim()
    .max(300, 'Notes cannot exceed 300 characters.')
    .optional()
    .default('')
});
