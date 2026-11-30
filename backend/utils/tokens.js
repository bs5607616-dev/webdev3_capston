import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import config from '../config/env.js';

const MAX_SESSIONS = 5; // refresh tokens kept per user (one per device)

// Refresh tokens are stored hashed (like passwords) so a database leak
// does not hand out usable tokens.
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const verifyAccessToken = (token) => jwt.verify(token, config.jwt.accessSecret);

export const verifyRefreshToken = (token) => jwt.verify(token, config.jwt.refreshSecret);

/**
 * Creates a new access + refresh token pair and records the hash of the refresh
 * token on the user document. The caller is responsible for saving the user.
 */
export const startSession = (user) => {
  const accessToken = jwt.sign({ id: user.id, role: user.role }, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessExpires,
  });

  // jti makes every refresh token unique, even if two are issued in the same second.
  const refreshToken = jwt.sign({ id: user.id, jti: crypto.randomUUID() }, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpires,
  });

  user.refreshTokens = [...(user.refreshTokens || []), hashToken(refreshToken)].slice(-MAX_SESSIONS);

  return { accessToken, refreshToken };
};
