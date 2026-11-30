import config from '../config/env.js';

// Minimal CORS handling so the React app (a different origin) can call the API.
const corsMiddleware = (req, res, next) => {
  const origin = req.headers.origin;

  if (origin && config.clientUrls.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }

  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
};

export default corsMiddleware;
