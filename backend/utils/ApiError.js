/**
 * Error with an HTTP status code. Throw it from controllers/middleware and the
 * centralised error handler turns it into a JSON response.
 */
class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export default ApiError;
