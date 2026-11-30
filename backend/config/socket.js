import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import config from './env.js';
import User from '../models/User.js';
import { room } from '../utils/notify.js';

/**
 * Attaches Socket.IO to the HTTP server.
 * Every socket must present a valid JWT access token in the handshake
 * (`auth: { token }`). Each authenticated user joins a private room named
 * `user:<id>`, so the server can push an alert to exactly one user and can tell
 * whether that user is currently online.
 */
export const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: config.clientUrls, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Unauthorized'));

      const payload = jwt.verify(token, config.jwt.accessSecret);
      const user = await User.findById(payload.id).select('role isActive');
      if (!user || !user.isActive) return next(new Error('Unauthorized'));

      socket.data.userId = user.id;
      socket.data.role = user.role;
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(room(socket.data.userId));
    socket.emit('socket:ready', { role: socket.data.role });
  });

  return io;
};
