import mongoose from 'mongoose';
import { RESPONSE_STATUS } from '../utils/constants.js';

const responseSchema = new mongoose.Schema(
  {
    // Relationships: a Response links one Request to one donor (User)
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Request',
      required: true,
    },
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: { values: RESPONSE_STATUS, message: 'Status must be accepted, declined or completed' },
      required: [true, 'Status is required'],
    },
    message: { type: String, trim: true, maxlength: [200, 'Message cannot exceed 200 characters'] },
    respondedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// A donor can respond to a given request only once (they may change their answer)
responseSchema.index({ request: 1, donor: 1 }, { unique: true });
// "My responses" history
responseSchema.index({ donor: 1, updatedAt: -1 });

export default mongoose.model('Response', responseSchema);
