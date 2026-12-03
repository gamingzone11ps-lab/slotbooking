import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const adminLoginSchema = z.object({
  username: z.string().trim().min(3, 'Username is required.').max(64),
  password: z.string().min(1, 'Password is required.').max(200)
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z
    .string()
    .min(10, 'New password must be at least 10 characters long.')
    .max(200)
});

export const listAdminBookingsQuerySchema = z.object({
  date: z.string().regex(DATE_REGEX).optional(),
  fromDate: z.string().regex(DATE_REGEX).optional(),
  toDate: z.string().regex(DATE_REGEX).optional(),
  resourceCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === 'GTA6' || v === 'MULTI_GAME')
    .optional(),
  status: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) =>
      ['CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(v)
    )
    .optional(),
  search: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});

export const adminCreateBookingSchema = z.object({
  resourceCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === 'GTA6' || v === 'MULTI_GAME', {
      message: 'Resource code must be GTA6 or MULTI_GAME.'
    }),
  date: z.string().regex(DATE_REGEX, 'Date must be in YYYY-MM-DD format.'),
  startTime: z.string().regex(TIME_REGEX, 'Start time must be in HH:mm format.'),
  durationMinutes: z.coerce.number().int().min(15).max(720),
  customer: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(10).max(20)
  }),
  memberCount: z.coerce.number().int().min(1).max(20),
  selectedGame: z.string().trim().max(100).nullable().optional(),
  notes: z.string().trim().max(300).optional().default('')
});

export const adminUpdateBookingSchema = z
  .object({
    resourceCode: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === 'GTA6' || v === 'MULTI_GAME')
      .optional(),
    date: z.string().regex(DATE_REGEX).optional(),
    startTime: z.string().regex(TIME_REGEX).optional(),
    durationMinutes: z.coerce.number().int().min(15).max(720).optional(),
    memberCount: z.coerce.number().int().min(1).max(20).optional(),
    selectedGame: z.string().trim().max(100).nullable().optional(),
    customer: z
      .object({
        name: z.string().trim().min(2).max(80).optional(),
        phone: z.string().trim().min(10).max(20).optional()
      })
      .optional(),
    notes: z.string().trim().max(300).optional(),
    reason: z.string().trim().max(300).optional()
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided for update.'
  });

export const cancelBookingSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(2, 'Please provide a cancellation reason.')
    .max(300)
});

export const auditLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  action: z.string().trim().max(64).optional()
});

export const createBlockSchema = z
  .object({
    scope: z.enum(['RESOURCE', 'VENUE']).default('RESOURCE'),
    resourceCode: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === 'GTA6' || v === 'MULTI_GAME')
      .nullable()
      .optional(),
    date: z.string().regex(DATE_REGEX, 'Date must be in YYYY-MM-DD format.'),
    startTime: z.string().regex(TIME_REGEX, 'Start time must be in HH:mm format.'),
    endTime: z.string().regex(TIME_REGEX, 'End time must be in HH:mm format.'),
    reason: z.string().trim().max(300).optional().default('')
  })
  .superRefine((data, ctx) => {
    if (data.scope === 'RESOURCE' && !data.resourceCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['resourceCode'],
        message: 'Resource code is required for a resource block.'
      });
    }
  });

export const calendarQuerySchema = z.object({
  date: z.string().regex(DATE_REGEX, 'Date must be in YYYY-MM-DD format.')
});

const pricingPairSchema = z.object({
  basePricePerHour: z.coerce.number().int().min(0).max(50000).optional(),
  additionalPersonPricePerHour: z.coerce
    .number()
    .int()
    .min(0)
    .max(50000)
    .optional()
});

export const updateSettingsSchema = z.object({
  shopName: z.string().trim().min(2).max(100).optional(),
  shopContact: z.string().trim().min(5).max(40).optional(),
  shopAddress: z.string().trim().max(300).optional(),
  openingTime: z.string().regex(TIME_REGEX).optional(),
  closingTime: z.string().regex(TIME_REGEX).optional(),
  operatingDays: z
    .array(z.coerce.number().int().min(0).max(6))
    .min(1)
    .optional(),
  closedDates: z.array(z.string().regex(DATE_REGEX)).optional(),
  slotDurationMinutes: z.coerce.number().int().min(15).max(240).optional(),
  maxConsecutiveSlots: z.coerce.number().int().min(1).max(12).optional(),
  maxVenueCapacity: z.coerce.number().int().min(1).max(100).optional(),
  maxAdvanceBookingDays: z.coerce.number().int().min(1).max(90).optional(),
  bookingCutoffMinutes: z.coerce.number().int().min(0).max(240).optional(),
  pricing: z
    .object({
      GTA6: pricingPairSchema.optional(),
      MULTI_GAME: pricingPairSchema.optional()
    })
    .optional()
});

export const updateResourceSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  gameList: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
  maxMembersPerBooking: z.coerce.number().int().min(1).max(20).optional(),
  isActive: z.boolean().optional()
});
