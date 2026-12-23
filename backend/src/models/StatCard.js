import mongoose from 'mongoose';

const statCardSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    kind: {
      type: String,
      enum: ['fixed', 'dynamic_count', 'dynamic_size', 'dynamic_official'],
      default: 'fixed',
    },
    fixedValue: {
      type: String,
      default: '',
      trim: true,
    },
    unit: {
      type: String,
      default: '',
      trim: true,
    },
    note: {
      type: String,
      default: '',
      trim: true,
    },
    isCustom: {
      type: Boolean,
      default: false,
    },
    order: {
      type: Number,
      required: true,
      default: 0,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform(_doc, ret) {
        delete ret._id;
        return ret;
      },
    },
  }
);

const StatCard =
  mongoose.models.StatCard || mongoose.model('StatCard', statCardSchema);

export default StatCard;
