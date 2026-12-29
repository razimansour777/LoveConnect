// Private chat (requirements 16-21). Sending is REST (validated here, saved in Messages),
// delivery is Socket.io: notify() to the room user:<id> of both members of the match.
const express = require('express');
const multer = require('multer');
const mysql = require('mysql2');
const pool = require('../db');
const config = require('../config');
const appConfig = require('../data/app.json');
const chatConfig = require('../data/chat.json');
const rules = require('../data/validation.json');
const { detectImageType, isAllowedType, saveChatImage, deleteChatImage, chatImageFile } = require('../utils/images');
const { AppError } = require('../utils/errors');
const { logAction } = require('../utils/logs');
const { notify, isOnline } = require('../utils/notify');
const { prepareText } = require('../utils/chat');
const { profileColumns, toProfile, splitInterests } = require('../utils/profile');
const { requireAuth, requireRegularUser } = require('../middleware/auth');
const { makeLimiter } = require('../middleware/rateLimits');

const router = express.Router();
router.use(requireAuth, requireRegularUser);

const MESSAGE_COLUMNS =
  'message_id, match_id, sender_id, receiver_id, message_text, message_type, image_url, is_read, created_at';
const displayName = (u) => u.full_name || u.username;
const toId = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// The match, only if I am one of its two users. null otherwise (also for a bad id).
// available = the other user is still an active regular user (not blocked).
async function loadMatchFor(matchIdParam, me) {
  const matchId = toId(matchIdParam);
  if (!matchId) return null;
  const [rows] = await pool.query(
    `SELECT m.match_id, m.created_at AS matched_at, u.is_blocked AS other_blocked, u.account_type AS other_type,
            ${profileColumns('u')}
     FROM Matches m
     JOIN Users u ON u.user_id = IF(m.user1_id = ?, m.user2_id, m.user1_id)
     WHERE m.match_id = ? AND (m.user1_id = ? OR m.user2_id = ?)`,
    [me, matchId, me, me]
  );
  const r = rows[0];
  if (!r) return null;
  return {
    match_id: r.match_id,
    created_at: r.matched_at,
    other_id: r.user_id,
    available: !r.other_blocked && r.other_type === 'user',
    other: r,
  };
}

const otherView = (chat) => (chat.available ? toProfile(chat.other) : { user_id: chat.other_id, unavailable: true });

async function failed(req, action, status, code, extra = {}) {
  if (action) {
    await logAction(req, req.user.user_id, action, { match_id: req.params.matchId ?? null, reason: code, ...extra });
  }
  return new AppError(status, code);
}

// Middleware: req.chat = the match, or 404 CHAT_NOT_FOUND (logged as deniedAction when given).
function chatMember(deniedAction) {
  return async (req, res, next) => {
    const chat = await loadMatchFor(req.params.matchId, req.user.user_id);
    if (!chat) throw await failed(req, deniedAction, 404, 'CHAT_NOT_FOUND');
    req.chat = chat;
    next();
  };
}

// Middleware for sending: the other user must still be available.
async function requireAvailable(req, res, next) {
  if (!req.chat.available) throw await failed(req, 'message_failed', 403, 'USER_UNAVAILABLE');
  next();
}

const logLimited = (req, code) => failed(req, 'message_failed', 429, code);
const messageLimiter = makeLimiter(config.rateLimits.messages, logLimited);
const imageLimiter = makeLimiter(config.rateLimits.chatImages, logLimited);

// Tells both users that I (the reader) have read everything I received in the match up to upTo:
// the sender's ticks turn to ✓✓, and my other tabs clear their counters.
function emitRead(chat, readerId, upTo) {
  const payload = { notification_type: 'messages_read', match_id: chat.match_id, reader_id: readerId, up_to_message_id: upTo };
  notify(readerId, payload);
  notify(chat.other_id, payload);
}

// After INSERT: re-select the saved row, deliver it to both users (all their tabs), log it.
async function deliver(req, chat, messageId, clientId) {
  const me = req.user;
  const [[message]] = await pool.query(`SELECT ${MESSAGE_COLUMNS} FROM Messages WHERE message_id = ?`, [messageId]);
  const receiverOnline = isOnline(chat.other_id);
  const payload = {
    notification_type: 'message',
    match_id: chat.match_id,
    message,
    client_id: clientId,
    user_id: me.user_id,
    user_name: displayName(me),
    profile_image_url: me.profile_image_url,
  };
  notify(chat.other_id, payload);
  notify(me.user_id, payload);
  await logAction(req, me.user_id, 'message', {
    match_id: chat.match_id,
    message_id: message.message_id,
    receiver_id: chat.other_id,
    message_type: message.message_type,
    length: message.message_text ? [...message.message_text].length : 0,
    receiver_online: receiverOnline,
  });
  return message;
}

// INSERT one message; receiver_id always comes from the match, never from the client.
async function insertMessage(req, chat, { text, type, imageUrl = null }) {
  try {
    const [ins] = await pool.query(
      `INSERT INTO Messages (match_id, sender_id, receiver_id, message_text, message_type, image_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [chat.match_id, req.user.user_id, chat.other_id, text, type, imageUrl]
    );
    return ins.insertId;
  } catch (err) {
    // The match was deleted between the check and the INSERT.
    if (err.code === 'ER_NO_REFERENCED_ROW_2') throw await failed(req, 'message_failed', 404, 'CHAT_NOT_FOUND');
    throw err;
  }
}

const clientIdOf = (body) =>
  typeof body?.client_id === 'string' && body.client_id.length <= 64 ? body.client_id : null;

// One page of a conversation, oldest first. cursor = { created_at, message_id } -> only older messages.
async function loadPage(matchId, cursor) {
  const where = cursor ? 'AND (created_at < ? OR (created_at = ? AND message_id < ?))' : '';
  const params = cursor ? [matchId, cursor.created_at, cursor.created_at, cursor.message_id] : [matchId];
  const [rows] = await pool.query(
    `SELECT ${MESSAGE_COLUMNS} FROM Messages
     WHERE match_id = ? ${where}
     ORDER BY created_at DESC, message_id DESC
     LIMIT ?`,
    [...params, chatConfig.page_size + 1]
  );
  const hasMore = rows.length > chatConfig.page_size;
  return { messages: rows.slice(0, chatConfig.page_size).reverse(), hasMore };
}

// ---------- conversation list and badge ----------

// GET /api/chats -> { ok, chats: [{ match_id, matched_at, user, last_message, unread_count }] }
// Every match of mine, the one with the newest activity first. Not logged.
router.get('/', async (req, res) => {
  const me = req.user.user_id;
  const [rows] = await pool.query(
    `SELECT m.match_id, m.created_at AS matched_at, u.is_blocked AS other_blocked, ${profileColumns('u')},
            lm.message_id AS last_id, lm.sender_id AS last_sender_id, lm.message_type AS last_type,
            lm.message_text AS last_text, lm.is_read AS last_is_read, lm.created_at AS last_at,
            (SELECT COUNT(*) FROM Messages x WHERE x.match_id = m.match_id AND x.receiver_id = ? AND x.is_read = 0)
              AS unread_count
     FROM Matches m
     JOIN Users u ON u.user_id = IF(m.user1_id = ?, m.user2_id, m.user1_id)
     LEFT JOIN Messages lm ON lm.message_id = (
       SELECT y.message_id FROM Messages y WHERE y.match_id = m.match_id
       ORDER BY y.created_at DESC, y.message_id DESC LIMIT 1)
     WHERE m.user1_id = ? OR m.user2_id = ?
     ORDER BY COALESCE(lm.created_at, m.created_at) DESC, m.match_id DESC`,
    [me, me, me, me]
  );
  const chats = rows.map((r) => ({
    match_id: r.match_id,
    matched_at: r.matched_at,
    user: r.other_blocked ? { user_id: r.user_id, unavailable: true } : toProfile(r),
    last_message: r.last_id
      ? {
          message_id: r.last_id,
          sender_id: r.last_sender_id,
          message_type: r.last_type,
          message_text: r.last_text,
          is_read: r.last_is_read,
          created_at: r.last_at,
        }
      : null,
    unread_count: Number(r.unread_count),
  }));
  res.json({ ok: true, chats });
});

// GET /api/chats/unread/count -> { ok, total }   (nav badge; not logged)
router.get('/unread/count', async (req, res) => {
  const [[{ total }]] = await pool.query(
    'SELECT COUNT(*) AS total FROM Messages WHERE receiver_id = ? AND is_read = 0',
    [req.user.user_id]
  );
  res.json({ ok: true, total: Number(total) });
});

// GET /api/chats/with/:userId -> { ok, match_id } or 404 NO_MATCH (for buttons that only know the user id)
router.get('/with/:userId', async (req, res) => {
  const me = req.user.user_id;
  const other = toId(req.params.userId);
  let match = null;
  if (other && other !== me) {
    [[match]] = await pool.query(
      'SELECT match_id FROM Matches WHERE user1_id = LEAST(?, ?) AND user2_id = GREATEST(?, ?)',
      [me, other, me, other]
    );
  }
  if (!match) {
    await logAction(req, me, 'open_chat_denied', { user_id: req.params.userId, reason: 'NO_MATCH' });
    throw new AppError(404, 'NO_MATCH');
  }
  res.json({ ok: true, match_id: match.match_id });
});

// ---------- one conversation ----------

// GET /api/chats/:matchId -> { ok, match, user, shared_interests, messages, has_more, total, sql? }
//   Opening the chat marks everything I received in it as read (is_read = 1) and tells both users.
// GET /api/chats/:matchId?before=<message_id> -> { ok, messages, has_more }   (older page; nothing marked, not logged)
router.get('/:matchId', chatMember('open_chat_denied'), async (req, res) => {
  const { chat } = req;
  const me = req.user.user_id;

  if (req.query.before !== undefined) {
    const beforeId = toId(req.query.before);
    const [[cursor]] = beforeId
      ? await pool.query('SELECT message_id, created_at FROM Messages WHERE message_id = ? AND match_id = ?', [
          beforeId,
          chat.match_id,
        ])
      : [[]];
    if (!cursor) throw new AppError(400, 'BAD_REQUEST');
    const page = await loadPage(chat.match_id, cursor);
    return res.json({ ok: true, messages: page.messages, has_more: page.hasMore });
  }

  const [upd] = await pool.query(
    'UPDATE Messages SET is_read = 1 WHERE match_id = ? AND receiver_id = ? AND is_read = 0',
    [chat.match_id, me]
  );
  const page = await loadPage(chat.match_id, null);
  if (upd.affectedRows > 0 && page.messages.length) {
    emitRead(chat, me, page.messages[page.messages.length - 1].message_id);
  }
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM Messages WHERE match_id = ?', [chat.match_id]);

  await logAction(req, me, 'open_chat', {
    match_id: chat.match_id,
    other_id: chat.other_id,
    marked_read: upd.affectedRows,
  });

  const mine = new Set(splitInterests(req.user.interests));
  const body = {
    ok: true,
    match: { match_id: chat.match_id, created_at: chat.created_at, available: chat.available },
    user: otherView(chat),
    shared_interests: chat.available ? splitInterests(chat.other.interests).filter((i) => mine.has(i)) : [],
    messages: page.messages,
    has_more: page.hasMore,
    total: Number(total),
  };
  if (appConfig.show_sql) {
    body.sql = mysql.format('SELECT * FROM Messages\nWHERE match_id = ?\nORDER BY created_at, message_id;', [
      chat.match_id,
    ]);
  }
  res.json(body);
});

// POST /api/chats/:matchId/messages  { text, client_id? } -> 201 { ok, message, client_id }
// message_type is decided here: 'emoji' when the text is only emojis, otherwise 'text'.
router.post('/:matchId/messages', messageLimiter, chatMember('message_failed'), requireAvailable, async (req, res) => {
  const prepared = prepareText(req.body?.text);
  if (prepared.code) throw await failed(req, 'message_failed', 400, prepared.code);

  const clientId = clientIdOf(req.body);
  const id = await insertMessage(req, req.chat, { text: prepared.text, type: prepared.type });
  const message = await deliver(req, req.chat, id, clientId);
  res.status(201).json({ ok: true, message, client_id: clientId });
});

// ---------- images ----------

// Same limits as profile images (data/validation.json), checked in memory before anything is written.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: rules.image.max_mb * 1024 * 1024, files: 1 },
}).single('image');

function receiveImage(req, res, next) {
  upload(req, res, async (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      return next(await failed(req, 'message_failed', tooLarge ? 413 : 400, tooLarge ? 'IMAGE_TOO_LARGE' : 'NO_IMAGE'));
    }
    next(err);
  });
}

// POST /api/chats/:matchId/images  multipart field "image" (+ optional client_id) -> 201 { ok, message, client_id }
// message_type 'image', message_text NULL, image_url /uploads/messages/<name>.
router.post(
  '/:matchId/images',
  imageLimiter,
  chatMember('message_failed'),
  requireAvailable,
  receiveImage,
  async (req, res) => {
    if (!req.file) throw await failed(req, 'message_failed', 400, 'NO_IMAGE');
    const type = detectImageType(req.file.buffer);
    const extra = { size: req.file.size };
    if (type === 'heic') throw await failed(req, 'message_failed', 400, 'HEIC_NOT_SUPPORTED', extra);
    if (!isAllowedType(type)) throw await failed(req, 'message_failed', 400, 'INVALID_IMAGE_TYPE', extra);

    const url = await saveChatImage(req.chat.match_id, req.file.buffer, type);
    let id;
    try {
      id = await insertMessage(req, req.chat, { text: null, type: 'image', imageUrl: url });
    } catch (err) {
      await deleteChatImage(url);
      throw err;
    }
    const message = await deliver(req, req.chat, id, clientIdOf(req.body));
    res.status(201).json({ ok: true, message, client_id: clientIdOf(req.body) });
  }
);

// GET /api/chats/images/:name -> the image file, only for the two members of its match. Not logged.
router.get('/images/:name', async (req, res) => {
  const img = chatImageFile(req.params.name);
  if (!img) throw new AppError(404, 'NOT_FOUND');
  const me = req.user.user_id;
  const [[row]] = await pool.query(
    `SELECT msg.message_id FROM Messages msg
     JOIN Matches m ON m.match_id = msg.match_id
     WHERE msg.match_id = ? AND msg.image_url = ? AND (m.user1_id = ? OR m.user2_id = ?)
     LIMIT 1`,
    [img.matchId, img.url, me, me]
  );
  if (!row) throw new AppError(404, 'NOT_FOUND');
  res.set({ 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
  await new Promise((resolve, reject) => {
    res.sendFile(img.file, (err) => {
      if (!err) return resolve();
      if (err.code === 'ENOENT' && !res.headersSent) return reject(new AppError(404, 'NOT_FOUND'));
      return res.headersSent ? resolve() : reject(err);
    });
  });
});

// POST /api/chats/:matchId/read  { up_to_message_id } -> { ok, marked }
// Used while the chat is open and visible, when new messages arrive. Not logged.
router.post('/:matchId/read', chatMember(null), async (req, res) => {
  const upTo = toId(req.body?.up_to_message_id);
  if (!upTo) throw new AppError(400, 'BAD_REQUEST');
  const me = req.user.user_id;
  const [upd] = await pool.query(
    'UPDATE Messages SET is_read = 1 WHERE match_id = ? AND receiver_id = ? AND is_read = 0 AND message_id <= ?',
    [req.chat.match_id, me, upTo]
  );
  if (upd.affectedRows > 0) emitRead(req.chat, me, upTo);
  res.json({ ok: true, marked: upd.affectedRows });
});

module.exports = router;
