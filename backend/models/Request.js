import mongoose from 'mongoose';
import { BLOOD_GROUPS, URGENCY_LEVELS, REQUEST_STATUS } from '../utils/constants.js';

const requestSchema = new mongoose.Schema(
  {
    // Relationship: a hospital (User with role "hospital") raises many requests
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    patientName: {
      type: String,
      required: [true, 'Patient name is required'],
      trim: true,
      maxlength: [80, 'Patient name cannot exceed 80 characters'],
    },
    bloodGroup: {
      type: String,
      required: [true, 'Blood group is required'],
      enum: { values: BLOOD_GROUPS, message: 'Blood group must be one of ' + BLOOD_GROUPS.join(', ') },
    },
    units: {
      type: Number,
      required: [true, 'Number of units is required'],
      min: [1, 'At least 1 unit is required'],
      max: [20, 'A single request cannot exceed 20 units'],
      validate: { validator: Number.isInteger, message: 'Units must be a whole number' },
    },
    urgency: {
      type: String,
      enum: { values: URGENCY_LEVELS, message: 'Urgency must be normal, urgent or critical' },
      default: 'normal',
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      lowercase: true,
      maxlength: [60, 'City cannot exceed 60 characters'],
    },
    neededBy: { type: Date },
    notes: { type: String, trim: true, maxlength: [300, 'Notes cannot exceed 300 characters'] },
    status: {
      type: String,
      enum: { values: REQUEST_STATUS, message: 'Invalid status' },
      default: 'open',
    },
    unitsFulfilled: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

// INDEXES
requestSchema.index({ status: 1, bloodGroup: 1, city: 1 }); // donors browsing open requests + stats
requestSchema.index({ hospital: 1, createdAt: -1 }); // a hospital's own request list

export default mongoose.model('Request', requestSchema);
