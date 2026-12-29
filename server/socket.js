// Socket.io with JWT authentication on the handshake.
// The client connects with io({ auth: { token } }). Invalid/expired token or deleted user -> UNAUTHORIZED,
// blocked user -> BLOCKED (err.data = { ok:false, code, message } with the Hebrew text).
const { Server } = require('socket.io');
const pool = require('./db');
const config = require('./config');
const { errorBody } = require('./utils/errors');
const { verifyAuthToken } = require('./utils/tokens');
const notify = require('./utils/notify');
const chatConfig = require('./data/chat.json');

function socketError(code) {
  const err = new Error(code);
  err.data = errorBody(code);
  return err;
}

function setupSocket(httpServer) {
  const io = new Server(httpServer, { cors: { origin: config.clientUrl } });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(socketError('UNAUTHORIZED'));
      let payload;
      try {
        payload = verifyAuthToken(token);
      } catch {
        return next(socketError('UNAUTHORIZED'));
      }
      const [rows] = await pool.query('SELECT user_id, is_blocked FROM Users WHERE user_id = ?', [payload.user_id]);
      if (!rows[0]) return next(socketError('UNAUTHORIZED'));
      if (rows[0].is_blocked) return next(socketError('BLOCKED'));
      socket.data.userId = rows[0].user_id;
      next();
    } catch (err) {
      console.error('[socket] auth failed:', err.message);
      next(socketError('SERVER_ERROR'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(notify.room(socket.data.userId));
    socket.data.lastTyping = 0;

    // Typing indicator: { match_id } -> 'chat:typing' { match_id, user_id } to the other member only.
    // Never stored or logged. At most one event per server_min_interval_ms per socket; the sender must
    // still be an unblocked member of the match (checked in the DB every time).
    socket.on('chat:typing', async (payload) => {
      const now = Date.now();
      if (now - socket.data.lastTyping < chatConfig.typing.server_min_interval_ms) return;
      socket.data.lastTyping = now;
      const matchId = Number(payload?.match_id);
      if (!Number.isInteger(matchId) || matchId <= 0) return;
      const me = socket.data.userId;
      try {
        const [rows] = await pool.query(
          `SELECT u.is_blocked, IF(m.user1_id = u.user_id, m.user2_id, m.user1_id) AS other_id
           FROM Users u
           JOIN Matches m ON m.match_id = ? AND (m.user1_id = u.user_id OR m.user2_id = u.user_id)
           WHERE u.user_id = ?`,
          [matchId, me]
        );
        const row = rows[0];
        if (!row) return;
        if (row.is_blocked) {
          socket.disconnect(true);
          return;
        }
        io.to(notify.room(row.other_id)).emit('chat:typing', { match_id: matchId, user_id: me });
      } catch (err) {
        console.error('[socket] typing failed:', err.message);
      }
    });
  });

  notify.init(io);
  return io;
}

module.exports = { setupSocket };
