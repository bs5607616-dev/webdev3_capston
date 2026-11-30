import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';

/** Protects a route: requires a valid access token and an active account. */
export const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Authentication required. Send "Authorization: Bearer <token>".');
  }

  const payload = verifyAccessToken(token); // TokenExpired/JsonWebToken errors -> 401 in error handler
  const user = await User.findById(payload.id);

  if (!user || !user.isActive) {
    throw new ApiError(401, 'This account no longer exists or has been deactivated');
  }

  req.user = user;
  next();
});

/** Role-based access control: allows only the listed roles. Use after protect. */
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, `Access denied. Allowed roles: ${roles.join(', ')}`));
    }
    return next();
  };
