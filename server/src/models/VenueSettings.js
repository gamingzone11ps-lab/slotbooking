import mongoose from 'mongoose';

const resourcePricingSchema = new mongoose.Schema(
  {
    basePricePerHour: {
      type: Number,
      required: true,
      min: 0
    },
    additionalPersonPricePerHour: {
      type: Number,
      required: true,
      min: 0
    }
  },
  { _id: false }
);

const venueSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'ACTIVE_SETTINGS',
      unique: true,
      immutable: true
    },
    shopName: {
      type: String,
      required: true,
      trim: true,
      default: 'Gaming Zone'
    },
    shopContact: {
      type: String,
      required: true,
      trim: true,
      default: '+91 93453 86055'
    },
    shopAddress: {
      type: String,
      trim: true,
      default: ''
    },
    timezone: {
      type: String,
      required: true,
      default: 'Asia/Kolkata'
    },
    openingTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
      default: '10:00'
    },
    closingTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
      default: '23:00'
    },
    // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    operatingDays: {
      type: [Number],
      default: [0, 1, 2, 3, 4, 5, 6]
    },
    closedDates: {
      type: [String],
      default: []
    },
    slotDurationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 240,
      default: 60
    },
    maxConsecutiveSlots: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
      default: 3
    },
    maxVenueCapacity: {
      type: Number,
      required: true,
      min: 1,
      max: 100,
      default: 6
    },
    maxAdvanceBookingDays: {
      type: Number,
      required: true,
      min: 1,
      max: 90,
      default: 7
    },
    bookingCutoffMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 240,
      default: 15
    },
    pricing: {
      GTA6: {
        type: resourcePricingSchema,
        required: true,
        default: () => ({
          basePricePerHour: 150,
          additionalPersonPricePerHour: 30
        })
      },
      MULTI_GAME: {
        type: resourcePricingSchema,
        required: true,
        default: () => ({
          basePricePerHour: 160,
          additionalPersonPricePerHour: 60
        })
      }
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdminUser',
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'venueSettings'
  }
);

export const VenueSettings =
  mongoose.models.VenueSettings ||
  mongoose.model('VenueSettings', venueSettingsSchema);
