import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { ROLES } from '../utils/constants.js';

const SALT_ROUNDS = 12;

const requiredForHospital = function () {
  return this.role === 'hospital';
};

// Treat empty strings from forms as "not provided"
const emptyToUndefined = (value) => (value === '' ? undefined : value);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // never returned unless explicitly requested
    },
    role: {
      type: String,
      enum: { values: ROLES, message: 'Role must be donor, hospital or admin' },
      default: 'donor',
    },
    phone: {
      type: String,
      trim: true,
      set: emptyToUndefined,
      required: [requiredForHospital, 'Phone number is required for hospitals'],
      match: [/^[0-9+\-\s]{7,15}$/, 'Please provide a valid phone number'],
    },
    // Hospitals keep their city here; donors keep theirs on the Donor profile.
    city: {
      type: String,
      trim: true,
      lowercase: true,
      set: emptyToUndefined,
      required: [requiredForHospital, 'City is required for hospitals'],
      maxlength: [60, 'City cannot exceed 60 characters'],
    },
    isActive: { type: Boolean, default: true },
    // SHA-256 hashes of valid refresh tokens (one per logged-in device)
    refreshTokens: { type: [String], default: [], select: false },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isActive: 1 });

// Hash the password whenever it is new or changed
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.refreshTokens;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('User', userSchema);
