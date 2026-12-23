import mongoose from 'mongoose';

const repositorySchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    badge: {
      type: String,
      enum: ['official', 'public', 'community'],
      default: 'public',
    },
    badgeLabel: {
      type: String,
      required: true,
      trim: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
    iconKey: {
      type: String,
      default: 'package',
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    size: {
      type: String,
      default: 'Custom',
      trim: true,
    },
    lastSynced: {
      type: String,
      default: '',
      trim: true,
    },
    protocols: {
      type: [String],
      default: ['HTTP', 'HTTPS', 'RSYNC'],
    },
    httpsUrl: {
      type: String,
      required: true,
      trim: true,
    },
    httpUrl: {
      type: String,
      required: true,
      trim: true,
    },
    rsyncUrl: {
      type: String,
      required: true,
      trim: true,
    },
    syncCommand: {
      type: String,
      default: '',
      trim: true,
    },
    setupSnippetTitle: {
      type: String,
      default: '',
      trim: true,
    },
    setupInstructions: {
      type: String,
      default: '',
      trim: true,
    },
    browseUrl: {
      type: String,
      required: true,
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
        delete ret.category;
        return ret;
      },
    },
  }
);

const Repository =
  mongoose.models.Repository || mongoose.model('Repository', repositorySchema);

export default Repository;
