import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

/** Runs when no route matched. */
export const notFound = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * Centralised error handler. Every error in the app ends up here and is
 * converted into { success: false, message, details? } with the right status code.
 */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  let status = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = err.details;

  if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid value for "${err.path}"`;
  } else if (err.code === 11000) {
    status = 409;
    const fields = Object.keys(err.keyPattern || {});
    message = fields.includes('email')
      ? 'An account with this email already exists'
      : `Duplicate value for: ${fields.join(', ') || 'unique field'}`;
  } else if (err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Token expired';
  } else if (err.name === 'JsonWebTokenError') {
    status = 401;
    message = 'Invalid token';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON in request body';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body too large';
  }

  if (status >= 500) {
    console.error(err);
    if (config.nodeEnv === 'production') message = 'Internal Server Error';
  }

  const body = { success: false, message };
  if (details) body.details = details;
  if (status >= 500 && config.nodeEnv !== 'production') body.stack = err.stack;

  res.status(status).json(body);
};
