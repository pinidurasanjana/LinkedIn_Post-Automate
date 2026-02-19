const mongoose = require('mongoose');

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: [100, 'Project name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Project description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    milestones: [milestoneSchema],
    tone: {
      type: String,
      enum: ['professional', 'inspirational', 'educational', 'casual', 'corporate', 'technical'],
      default: 'professional',
    },
    audienceLevel: {
      type: String,
      enum: ['novice', 'intermediate', 'expert'],
      default: 'intermediate',
    },
    postingIntervalDays: {
      type: Number,
      default: 3,
      min: 1,
      max: 30,
    },
    postLength: {
      type: String,
      enum: ['short', 'medium', 'long'],
      default: 'medium',
    },
    includeImages: {
      type: Boolean,
      default: false,
    },
    imageType: {
      type: String,
      enum: ['dalle', 'quickchart', 'none'],
      default: 'none',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    totalPostsGenerated: {
      type: Number,
      default: 0,
    },
    nextScheduledDate: {
      type: Date,
    },
    tags: [{ type: String, trim: true }],
    cronJobId: { type: String },
  },
  { timestamps: true }
);

projectSchema.index({ userId: 1, createdAt: -1 });

const Project = mongoose.model('Project', projectSchema);
module.exports = Project;
