import { z } from 'zod';

const INDIAN_MOBILE_COMPACT = /^(?:(?:\+?91|0)?[6-9]\d{9})$/;

export const bookingFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your name (at least 2 characters).')
    .max(80, 'Name must be 80 characters or less.'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => INDIAN_MOBILE_COMPACT.test(val.replace(/[\s\-().]/g, '')),
      'Enter a valid 10-digit Indian mobile number.'
    ),
  durationMinutes: z.number().int().min(60),
  memberCount: z.number().int().min(1).max(6),
  selectedGame: z.string().optional(),
  notes: z
    .string()
    .trim()
    .max(300, 'Notes must be 300 characters or less.')
    .optional()
});

export type BookingFormValues = z.infer<typeof bookingFormSchema>;
