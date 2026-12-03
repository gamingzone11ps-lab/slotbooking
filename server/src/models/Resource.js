import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: '',
      trim: true
    },
    gameList: {
      type: [String],
      default: []
    },
    maxMembersPerBooking: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
      default: 4
    },
    isActive: {
      type: Boolean,
      default: true
    },
    sortOrder: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true,
    collection: 'resources'
  }
);

resourceSchema.index({ isActive: 1, sortOrder: 1 });

export const Resource =
  mongoose.models.Resource || mongoose.model('Resource', resourceSchema);
