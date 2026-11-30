import User from '../models/User.js';
import Donor from '../models/Donor.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { startSession, verifyRefreshToken, hashToken } from '../utils/tokens.js';

// Rejects non-string input (blocks NoSQL operator injection such as { "$gt": "" })
const assertStrings = (fields) => {
  for (const [name, value] of Object.entries(fields)) {
    if (typeof value !== 'string' || !value.trim()) {
      throw new ApiError(400, `${name} is required`);
    }
  }
};

const withDonorProfile = async (user) =>
  user.role === 'donor' ? Donor.findOne({ user: user._id }) : null;

// POST /api/auth/register  (donor or hospital)
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'donor', phone, city, bloodGroup, lastDonationDate } = req.body;

  if (role === 'admin') throw new ApiError(403, 'Admin accounts cannot be self-registered');
  if (!['donor', 'hospital'].includes(role)) throw new ApiError(400, 'Role must be donor or hospital');
  assertStrings({ name, email, password });

  const user = new User({ name, email, password, role, phone, city: role === 'hospital' ? city : undefined });
  const donor =
    role === 'donor'
      ? new Donor({ user: user._id, bloodGroup, city, lastDonationDate: lastDonationDate || undefined })
      : null;

  // Validate everything first so we never save a user without a valid donor profile
  await user.validate();
  if (donor) await donor.validate();

  const tokens = startSession(user);
  await user.save();

  if (donor) {
    try {
      await donor.save();
    } catch (error) {
      await User.deleteOne({ _id: user._id }); // roll back the half-created account
      throw error;
    }
  }

  res.status(201).json({ success: true, user, donor, ...tokens });
});

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  assertStrings({ email, password });

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password +refreshTokens');

  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated');

  const tokens = startSession(user);
  await user.save();

  const donor = await withDonorProfile(user);
  res.json({ success: true, user, donor, ...tokens });
});

// POST /api/auth/refresh  - rotates the refresh token
export const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (typeof refreshToken !== 'string') throw new ApiError(400, 'refreshToken is required');

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const user = await User.findById(payload.id).select('+refreshTokens');
  if (!user || !user.isActive) throw new ApiError(401, 'Invalid or expired refresh token');

  const hash = hashToken(refreshToken);
  if (!user.refreshTokens.includes(hash)) {
    // A valid token that is no longer stored was already used: treat it as theft
    // and sign the user out everywhere.
    user.refreshTokens = [];
    await user.save();
    throw new ApiError(401, 'Refresh token reuse detected. Please log in again.');
  }

  user.refreshTokens = user.refreshTokens.filter((stored) => stored !== hash);
  const tokens = startSession(user);
  await user.save();

  res.json({ success: true, ...tokens });
});

// POST /api/auth/logout  - invalidates the given refresh token
export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (typeof refreshToken === 'string') {
    try {
      const payload = verifyRefreshToken(refreshToken);
      await User.updateOne({ _id: payload.id }, { $pull: { refreshTokens: hashToken(refreshToken) } });
    } catch {
      // expired/invalid token: nothing to revoke
    }
  }

  res.json({ success: true, message: 'Logged out' });
});

// GET /api/auth/me
export const me = asyncHandler(async (req, res) => {
  const donor = await withDonorProfile(req.user);
  res.json({ success: true, user: req.user, donor });
});
