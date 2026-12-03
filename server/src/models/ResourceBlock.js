import mongoose from 'mongoose';

export const BLOCK_SCOPES = Object.freeze(['RESOURCE', 'VENUE']);

const resourceBlockSchema = new mongoose.Schema(
  {
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      default: null
    },
    resourceCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: null
    },
    scope: {
      type: String,
      enum: BLOCK_SCOPES,
      required: true,
      default: 'RESOURCE'
    },
    startAt: {
      type: Date,
      required: true
    },
    endAt: {
      type: Date,
      required: true
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    createdByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdminUser',
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true,
    collection: 'resourceBlocks'
  }
);

resourceBlockSchema.index({
  isActive: 1,
  scope: 1,
  resourceId: 1,
  startAt: 1,
  endAt: 1
});

export const ResourceBlock =
  mongoose.models.ResourceBlock ||
  mongoose.model('ResourceBlock', resourceBlockSchema);
