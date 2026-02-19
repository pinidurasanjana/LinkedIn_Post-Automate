const mongoose = require('mongoose');

const revisionSchema = new mongoose.Schema(
  {
    content: { type: String },
    editedBy: { type: String, default: 'user' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const postDraftSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
    },
    contentText: {
      type: String,
      required: true,
      maxlength: [3000, 'Post content cannot exceed 3000 characters'],
    },
    imageUrl: {
      type: String,
      default: null,
    },
    imagePrompt: {
      type: String,
      default: null,
    },
    imageType: {
      type: String,
      enum: ['dalle', 'quickchart', 'none'],
      default: 'none',
    },
    scheduledDate: {
      type: Date,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'published'],
      default: 'pending',
      index: true,
    },
    tone: { type: String },
    audienceLevel: { type: String },
    postType: {
      type: String,
      enum: ['milestone', 'tutorial', 'reflection', 'summary', 'announcement', 'tip'],
      default: 'milestone',
    },
    revisionHistory: [revisionSchema],
    sinhalaContent: {
      type: String,
      default: null,
    },
    generationPrompt: {
      type: String,
      select: false,
    },
    approvedAt: { type: Date },
    rejectedAt: { type: Date },
    rejectionReason: { type: String },
  },
  { timestamps: true }
);

postDraftSchema.index({ projectId: 1, sequenceNumber: 1 }, { unique: true });
postDraftSchema.index({ userId: 1, status: 1, scheduledDate: 1 });

const PostDraft = mongoose.model('PostDraft', postDraftSchema);
module.exports = PostDraft;
