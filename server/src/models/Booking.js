import mongoose from 'mongoose';

export const BOOKING_STATUSES = Object.freeze([
  'CONFIRMED',
  'CANCELLED',
  'COMPLETED',
  'NO_SHOW'
]);

export const BOOKING_SOURCES = Object.freeze(['CUSTOMER', 'ADMIN']);

const pricingSnapshotSchema = new mongoose.Schema(
  {
    basePricePerHour: { type: Number, required: true, min: 0 },
    additionalPersonPricePerHour: { type: Number, required: true, min: 0 },
    memberCount: { type: Number, required: true, min: 1 },
    durationMinutes: { type: Number, required: true, min: 15 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'INR' }
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: undefined
    },
    customer: {
      name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 80
      },
      phone: {
        type: String,
        required: true,
        trim: true
      },
      normalizedPhone: {
        type: String,
        required: true,
        trim: true
      }
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      required: true
    },
    resourceCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    startAt: {
      type: Date,
      required: true
    },
    endAt: {
      type: Date,
      required: true
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 15
    },
    memberCount: {
      type: Number,
      required: true,
      min: 1,
      max: 20
    },
    selectedGame: {
      type: String,
      trim: true,
      default: null
    },
    pricingSnapshot: {
      type: pricingSnapshotSchema,
      required: true
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'CONFIRMED',
      required: true
    },
    source: {
      type: String,
      enum: BOOKING_SOURCES,
      default: 'CUSTOMER',
      required: true
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    cancellation: {
      reason: { type: String, default: null },
      cancelledAt: { type: Date, default: null },
      cancelledBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AdminUser',
        default: null
      }
    }
  },
  {
    timestamps: true,
    collection: 'bookings'
  }
);

bookingSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } }
  }
);
bookingSchema.index({ resourceId: 1, startAt: 1, endAt: 1, status: 1 });
bookingSchema.index({ 'customer.normalizedPhone': 1, createdAt: -1 });
bookingSchema.index({ startAt: 1, status: 1 });

export const Booking =
  mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
