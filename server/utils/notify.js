// Real-time notifications over Socket.io. Every user's sockets join the room user:<id>.
// One event name, "notification", with the F16 fields: notification_type, match_id, user_name, ...
let io = null;

function init(server) {
  io = server;
}

const room = (userId) => `user:${userId}`;

// True when the user has at least one connected socket (any tab or device).
function isOnline(userId) {
  return !!io && (io.sockets.adapter.rooms.get(room(userId))?.size || 0) > 0;
}

// user_id of every user with at least one connected socket right now (distinct user:<id> rooms).
function onlineUserIds() {
  if (!io) return [];
  const ids = [];
  for (const [name, sockets] of io.sockets.adapter.rooms) {
    const m = /^user:(\d+)$/.exec(name);
    if (m && sockets.size > 0) ids.push(Number(m[1]));
  }
  return ids;
}

function notify(userId, payload) {
  if (io) io.to(room(userId)).emit('notification', payload);
}

// Drops every live socket of the user (after an admin blocked or deleted them). The client reconnects,
// the handshake is refused (BLOCKED / UNAUTHORIZED) and the client ends the session.
function disconnectUser(userId) {
  if (io) io.in(room(userId)).disconnectSockets(true);
}

module.exports = { init, isOnline, onlineUserIds, notify, room, disconnectUser };
