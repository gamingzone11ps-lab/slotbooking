import mongoose from 'mongoose';

const bookingGuardSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true
    },
    version: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true,
    collection: 'bookingGuards',
    _id: false
  }
);

export const BookingGuard =
  mongoose.models.BookingGuard ||
  mongoose.model('BookingGuard', bookingGuardSchema);
