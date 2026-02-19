const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    preferences: {
      defaultTone: {
        type: String,
        enum: ['professional', 'inspirational', 'educational', 'casual', 'corporate', 'technical'],
        default: 'professional',
      },
      defaultAudienceLevel: {
        type: String,
        enum: ['novice', 'intermediate', 'expert'],
        default: 'intermediate',
      },
      defaultPostingIntervalDays: {
        type: Number,
        default: 3,
        min: 1,
        max: 30,
      },
    },
    postsGeneratedToday: {
      type: Number,
      default: 0,
    },
    lastPostGenerationDate: {
      type: Date,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  const salt = await bcrypt.genSalt(12);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Reset daily post count
userSchema.methods.resetDailyCountIfNeeded = function () {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (!this.lastPostGenerationDate || this.lastPostGenerationDate < today) {
    this.postsGeneratedToday = 0;
    this.lastPostGenerationDate = new Date();
  }
};

const User = mongoose.model('User', userSchema);
module.exports = User;
