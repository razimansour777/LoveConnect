// Likes (requirements 12-14): send a like, like states for cards, likes I received.
const express = require('express');
const pool = require('../db');
const messages = require('../data/messages.json');
const searchConfig = require('../data/search.json');
const { AppError } = require('../utils/errors');
const { logAction } = require('../utils/logs');
const { notify, isOnline } = require('../utils/notify');
const { PROFILE_COLUMNS, profileColumns, toProfile } = require('../utils/profile');
const { requireAuth, requireRegularUser } = require('../middleware/auth');
const { inTransaction } = require('../utils/transaction');

const router = express.Router();
router.use(requireAuth, requireRegularUser);

const displayName = (u) => u.full_name || u.username;

// POST /api/likes  { receiver_id }
//   -> 201 { ok, status:'liked', message }  or  201 { ok, status:'matched', message, match }
router.post('/', async (req, res) => {
  const me = req.user;
  const receiverId = Number(req.body?.receiver_id);

  const fail = async (status, code) => {
    await logAction(req, me.user_id, 'like_failed', { receiver_id: req.body?.receiver_id ?? null, reason: code });
    return new AppError(status, code);
  };
  if (!Number.isInteger(receiverId) || receiverId <= 0) throw await fail(404, 'PROFILE_NOT_FOUND');
  if (receiverId === me.user_id) throw await fail(400, 'CANNOT_LIKE_SELF');

  let outcome;
  try {
    outcome = await inTransaction(async (conn) => {
      // 1. Lock both users in a fixed order: two people liking each other at the same moment
      //    are serialized here, so the second one always sees the first one's like.
      const [users] = await conn.query(
        'SELECT user_id, account_type, is_blocked FROM Users WHERE user_id IN (?, ?) ORDER BY user_id FOR UPDATE',
        [me.user_id, receiverId]
      );
      const receiver = users.find((u) => u.user_id === receiverId);
      if (!receiver || receiver.account_type !== 'user' || receiver.is_blocked) {
        throw new AppError(404, 'PROFILE_NOT_FOUND');
      }

      // 2. Save the like. UNIQUE(sender_id, receiver_id) rejects a second like.
      let likeId;
      try {
        const [ins] = await conn.query('INSERT INTO Likes (sender_id, receiver_id) VALUES (?, ?)', [
          me.user_id,
          receiverId,
        ]);
        likeId = ins.insertId;
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') throw new AppError(409, 'ALREADY_LIKED');
        throw err;
      }
      const [[like]] = await conn.query('SELECT created_at FROM Likes WHERE like_id = ?', [likeId]);

      // 3. Did they already like me? (locking read: sees the latest committed data)
      const [back] = await conn.query(
        'SELECT like_id FROM Likes WHERE sender_id = ? AND receiver_id = ? LOCK IN SHARE MODE',
        [receiverId, me.user_id]
      );
      if (!back.length) return { likeId, likeCreatedAt: like.created_at, match: null };

      // 4. Mutual -> one Matches row, smaller user id first. INSERT IGNORE + UNIQUE(user1_id, user2_id)
      //    means a second attempt can never create a duplicate.
      const [insMatch] = await conn.query(
        'INSERT IGNORE INTO Matches (user1_id, user2_id) VALUES (LEAST(?, ?), GREATEST(?, ?))',
        [me.user_id, receiverId, me.user_id, receiverId]
      );
      const [[match]] = await conn.query(
        'SELECT match_id, user1_id, user2_id, created_at FROM Matches WHERE user1_id = LEAST(?, ?) AND user2_id = GREATEST(?, ?)',
        [me.user_id, receiverId, me.user_id, receiverId]
      );
      return { likeId, likeCreatedAt: like.created_at, match, matchCreated: insMatch.affectedRows === 1 };
    });
  } catch (err) {
    if (err instanceof AppError) throw await fail(err.status, err.code);
    throw err;
  }

  // ---- after COMMIT: logs and notifications ----
  const receiverOnline = isOnline(receiverId);
  const { likeId, likeCreatedAt, match, matchCreated } = outcome;
  await logAction(req, me.user_id, 'like', {
    receiver_id: receiverId,
    like_id: likeId,
    receiver_online: receiverOnline,
    matched: !!match,
  });

  const [[receiverRow]] = await pool.query(`SELECT ${PROFILE_COLUMNS} FROM Users WHERE user_id = ?`, [receiverId]);
  const fromMe = {
    user_id: me.user_id,
    user_name: displayName(me),
    profile_image_url: me.profile_image_url,
  };

  if (!match) {
    notify(receiverId, { notification_type: 'like', like_id: likeId, ...fromMe, created_at: likeCreatedAt });
    return res.status(201).json({ ok: true, status: 'liked', message: messages.success.LIKE_SENT });
  }

  if (matchCreated) {
    await logAction(req, me.user_id, 'match', {
      match_id: match.match_id,
      user1_id: match.user1_id,
      user2_id: match.user2_id,
    });
  }
  // Both users get the match (the sender too: their other tabs/devices).
  notify(receiverId, { notification_type: 'match', match_id: match.match_id, ...fromMe, created_at: match.created_at });
  notify(me.user_id, {
    notification_type: 'match',
    match_id: match.match_id,
    user_id: receiverId,
    user_name: displayName(receiverRow),
    profile_image_url: receiverRow.profile_image_url,
    created_at: match.created_at,
  });

  res.status(201).json({
    ok: true,
    status: 'matched',
    message: messages.success.MATCH,
    match: { match_id: match.match_id, created_at: match.created_at, user: toProfile(receiverRow) },
  });
});

// GET /api/likes/status?ids=12,13 -> { ok, statuses: { "12": "none"|"liked"|"liked_me"|"matched" } }
router.get('/status', async (req, res) => {
  const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
  const ids = [...new Set(raw.split(',').filter(Boolean).map(Number))];
  if (!ids.length || ids.length > searchConfig.page_size * 4 || !ids.every((n) => Number.isInteger(n) && n > 0)) {
    throw new AppError(400, 'BAD_REQUEST');
  }
  const me = req.user.user_id;
  const [sent] = await pool.query('SELECT receiver_id AS id FROM Likes WHERE sender_id = ? AND receiver_id IN (?)', [
    me,
    ids,
  ]);
  const [received] = await pool.query('SELECT sender_id AS id FROM Likes WHERE receiver_id = ? AND sender_id IN (?)', [
    me,
    ids,
  ]);
  const [matched] = await pool.query(
    `SELECT IF(user1_id = ?, user2_id, user1_id) AS id FROM Matches
     WHERE (user1_id = ? AND user2_id IN (?)) OR (user2_id = ? AND user1_id IN (?))`,
    [me, me, ids, me, ids]
  );
  const has = (rows) => new Set(rows.map((r) => r.id));
  const [s, r, m] = [has(sent), has(received), has(matched)];
  const statuses = {};
  for (const id of ids) {
    statuses[id] = m.has(id) ? 'matched' : s.has(id) ? 'liked' : r.has(id) ? 'liked_me' : 'none';
  }
  res.json({ ok: true, statuses });
});

// Likes I received and have not answered, from users who are still active.
const RECEIVED_FROM = `
  FROM Likes l
  JOIN Users u ON u.user_id = l.sender_id
  WHERE l.receiver_id = ?
    AND u.account_type = 'user' AND u.is_blocked = 0
    AND NOT EXISTS (SELECT 1 FROM Likes back WHERE back.sender_id = l.receiver_id AND back.receiver_id = l.sender_id)`;

// GET /api/likes/received/count -> { ok, total }   (for the nav badge; not logged)
router.get('/received/count', async (req, res) => {
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${RECEIVED_FROM}`, [req.user.user_id]);
  res.json({ ok: true, total });
});

// GET /api/likes/received -> { ok, total, likes: [{ like_id, created_at, user }] }
router.get('/received', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT l.like_id, l.created_at AS liked_at, ${profileColumns('u')} ${RECEIVED_FROM}
     ORDER BY l.created_at DESC, l.like_id DESC`,
    [req.user.user_id]
  );
  await logAction(req, req.user.user_id, 'view_likes_received', { total: rows.length });
  res.json({
    ok: true,
    total: rows.length,
    likes: rows.map((r) => ({ like_id: r.like_id, created_at: r.liked_at, user: toProfile(r) })),
  });
});

module.exports = router;
