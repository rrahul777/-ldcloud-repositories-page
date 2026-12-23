import mongoose from 'mongoose';

const peeringRouteSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    siteId: {
      type: String,
      default: '',
      trim: true,
    },
    distance: {
      type: String,
      required: true,
      trim: true,
    },
    barPercent: {
      type: Number,
      min: 8,
      max: 96,
      default: 35,
    },
    upstream: {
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

const PeeringRoute =
  mongoose.models.PeeringRoute ||
  mongoose.model('PeeringRoute', peeringRouteSchema);

export default PeeringRoute;
