// Helpers for pushing real-time events to individual users over Socket.IO.

export const room = (userId) => `user:${userId}`;

/** A user is "online" when at least one of their sockets is in their private room. */
export const isOnline = (io, userId) => Boolean(io?.sockets.adapter.rooms.get(room(userId))?.size);

/** Sends the event only if the user is online. Returns true when it was delivered. */
export const emitToUser = (io, userId, event, payload) => {
  if (!isOnline(io, userId)) return false;
  io.to(room(userId)).emit(event, payload);
  return true;
};
