import User from '../models/User.js';
import Donor from '../models/Donor.js';
import Request from '../models/Request.js';
import Response from '../models/Response.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ROLES } from '../utils/constants.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/admin/users?role=&search=&page=&limit=   (admin)
export const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const filter = {};
  if (ROLES.includes(req.query.role)) filter.role = req.query.role;
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const pattern = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    users,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

// PATCH /api/admin/users/:id/status   body: { isActive: boolean }   (admin)
export const setUserStatus = asyncHandler(async (req, res) => {
  if (typeof req.body.isActive !== 'boolean') throw new ApiError(400, 'isActive must be true or false');

  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (user.role === 'admin') throw new ApiError(403, 'Admin accounts cannot be deactivated');

  user.isActive = req.body.isActive;
  if (!user.isActive) user.refreshTokens = []; // sign the user out everywhere
  await user.save();

  res.json({ success: true, user });
});

// DELETE /api/admin/users/:id   (admin) - removes the user and everything linked to them
export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (user.role === 'admin') throw new ApiError(403, 'Admin accounts cannot be deleted');

  if (user.role === 'donor') {
    await Promise.all([Donor.deleteOne({ user: user._id }), Response.deleteMany({ donor: user._id })]);
  } else if (user.role === 'hospital') {
    const requests = await Request.find({ hospital: user._id }).select('_id');
    await Response.deleteMany({ request: { $in: requests.map((r) => r._id) } });
    await Request.deleteMany({ hospital: user._id });
  }

  await user.deleteOne();
  res.json({ success: true, message: 'User and related data deleted' });
});
