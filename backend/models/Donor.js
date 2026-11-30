import mongoose from 'mongoose';
import { BLOOD_GROUPS } from '../utils/constants.js';
import { isEligible, nextEligibleDate } from '../utils/eligibility.js';

const donorSchema = new mongoose.Schema(
  {
    // Relationship: one Donor profile belongs to exactly one User
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    bloodGroup: {
      type: String,
      required: [true, 'Blood group is required'],
      enum: { values: BLOOD_GROUPS, message: 'Blood group must be one of ' + BLOOD_GROUPS.join(', ') },
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      lowercase: true,
      maxlength: [60, 'City cannot exceed 60 characters'],
    },
    lastDonationDate: {
      type: Date,
      validate: {
        validator: (value) => !value || value <= new Date(),
        message: 'Last donation date cannot be in the future',
      },
    },
    // Donors can pause alerts (e.g. travelling or unwell)
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// INDEX: powers the donor matching query (group + city + availability + eligibility)
donorSchema.index({ bloodGroup: 1, city: 1, isAvailable: 1, lastDonationDate: 1 });

donorSchema.virtual('isEligible').get(function () {
  return isEligible(this.lastDonationDate);
});

donorSchema.virtual('nextEligibleDate').get(function () {
  return nextEligibleDate(this.lastDonationDate);
});

export default mongoose.model('Donor', donorSchema);
