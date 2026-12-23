import mongoose from 'mongoose';

const activeTabSchema = new mongoose.Schema(
  {
    tabId: {
      type: String,
      required: true,
      trim: true,
    },
    lastSeenAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    gen: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const adminSessionSchema = new mongoose.Schema(
  {
    sid: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    role: {
      type: String,
      default: 'admin',
      trim: true,
    },
    loggedInAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    activeTabs: {
      type: [activeTabSchema],
      default: [],
    },
    closedAt: {
      type: Date,
      default: null,
    },
    revoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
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

adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
adminSessionSchema.index({ revoked: 1, closedAt: 1 });

const AdminSession =
  mongoose.models.AdminSession ||
  mongoose.model('AdminSession', adminSessionSchema);

export default AdminSession;
