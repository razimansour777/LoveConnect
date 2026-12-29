// /api/admin/users : the list of all registered users (requirement 24).
// No paging: with the "all" filter and no search the list has exactly COUNT(*) rows of Users (admins included).
const express = require('express');
const pool = require('../../db');
const adminConfig = require('../../data/admin.json');
const messages = require('../../data/messages.json');
const { AppError } = require('../../utils/errors');
const { logAction } = require('../../utils/logs');
const { onlineUserIds, disconnectUser } = require('../../utils/notify');
const { displaySql, toId } = require('../../utils/admin');
const { inTransaction } = require('../../utils/transaction');
const { deleteProfileImage, deleteChatImage } = require('../../utils/images');
const { lockTarget, setBlocked, actionFailed, targetDetails } = require('../../utils/adminUsers');

const router = express.Router();

const FILTERS = new Map(adminConfig.user_filters.map((f) => [f.value, f]));

// email_verified: the user opened the verification link (a verify_email row in Activity_Logs).
const LIST_COLUMNS = `user_id, username, email, full_name, age, gender, location, account_type, is_blocked,
  created_at, last_login,
  EXISTS(SELECT 1 FROM Activity_Logs l WHERE l.user_id = Users.user_id AND l.action_type = 'verify_email') AS email_verified`;

const likeValue = (s) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;

// GET /api/admin/users?q=&status=  -> { ok, users, shown, total, sql, total_sql }
// q: part of the full name, username or email. status: a value from data/admin.json user_filters.
router.get('/', async (req, res) => {
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : adminConfig.default_user_filter;
  const filter = FILTERS.get(status);
  if (!filter) throw new AppError(400, 'BAD_REQUEST');
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if ([...q].length > adminConfig.search_max_length) throw new AppError(400, 'BAD_REQUEST');

  const where = [];
  const params = [];
  if (filter.where) where.push(`(${filter.where})`);
  if (q) {
    where.push('(full_name LIKE ? OR username LIKE ? OR email LIKE ?)');
    params.push(likeValue(q), likeValue(q), likeValue(q));
  }
  const whereSql = where.length ? `\nWHERE ${where.join('\n  AND ')}` : '';
  const listSql = `SELECT ${LIST_COLUMNS}\nFROM Users${whereSql}\nORDER BY user_id`;

  const [rows] = await pool.query(listSql, params);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM Users');
  const online = new Set(onlineUserIds());

  const users = rows.map((u) => ({
    ...u,
    is_blocked: !!u.is_blocked,
    email_verified: !!u.email_verified,
    online: online.has(u.user_id) && u.account_type === 'user' && !u.is_blocked,
  }));

  await logAction(req, req.user.user_id, 'admin_view_users', { q: q || null, status, shown: users.length, total });

  res.json({
    ok: true,
    status,
    q,
    users,
    shown: users.length,
    total,
    sql: displaySql(`${listSql};`, params),
    total_sql: displaySql('SELECT COUNT(*) FROM Users;'),
  });
});

// POST /api/admin/users/:id/block | /unblock  (requirement 25, UC-007, F6.9 action)
// -> { ok, message, user: { user_id, is_blocked } }. A blocked user's live sockets are dropped at once;
// every later request is refused by requireAuth (403 BLOCKED) and login by POST /auth/login.
function blockRoute(blocked) {
  const action = blocked ? 'admin_block_user' : 'admin_unblock_user';
  return async (req, res) => {
    const targetId = toId(req.params.id);
    let target;
    try {
      target = await inTransaction(async (conn) => {
        const t = await lockTarget(conn, req.user.user_id, targetId);
        await setBlocked(conn, t, blocked);
        return t;
      });
    } catch (err) {
      throw await actionFailed(req, action, err, { target_user_id: targetId ?? String(req.params.id).slice(0, 20) });
    }

    await logAction(req, req.user.user_id, action, targetDetails(target));
    if (blocked) disconnectUser(target.user_id);
    res.json({
      ok: true,
      message: messages.success[blocked ? 'USER_BLOCKED' : 'USER_UNBLOCKED'],
      user: { user_id: target.user_id, is_blocked: blocked },
    });
  };
}

router.post('/:id/block', blockRoute(true));
router.post('/:id/unblock', blockRoute(false));

// DELETE /api/admin/users/:id  { confirm_username }  (requirement 26, F6.9 action delete)
// -> { ok, message, removed }. The FKs cascade Likes, Matches, Messages and Reports (as reporter and as
// reported); Activity_Logs rows stay with user_id = NULL (history kept). The profile image and every chat
// image of the deleted messages are removed from disk after the commit.
router.delete('/:id', async (req, res) => {
  const targetId = toId(req.params.id);
  const confirm = typeof req.body?.confirm_username === 'string' ? req.body.confirm_username.trim() : '';
  let result;
  try {
    result = await inTransaction(async (conn) => {
      const target = await lockTarget(conn, req.user.user_id, targetId);
      if (confirm !== target.username) throw new AppError(400, 'CONFIRM_USERNAME_MISMATCH');
      const id = target.user_id;
      const [[removed]] = await conn.query(
        `SELECT
          (SELECT COUNT(*) FROM Likes    WHERE sender_id = ? OR receiver_id = ?)   AS likes,
          (SELECT COUNT(*) FROM Matches  WHERE user1_id = ? OR user2_id = ?)       AS matches,
          (SELECT COUNT(*) FROM Messages WHERE sender_id = ? OR receiver_id = ?)   AS messages,
          (SELECT COUNT(*) FROM Reports  WHERE reporter_id = ? OR reported_id = ?) AS reports`,
        [id, id, id, id, id, id, id, id]
      );
      const [images] = await conn.query(
        'SELECT image_url FROM Messages WHERE (sender_id = ? OR receiver_id = ?) AND image_url IS NOT NULL',
        [id, id]
      );
      await conn.query('DELETE FROM Users WHERE user_id = ?', [id]);
      return { target, removed, chatImages: images.map((r) => r.image_url) };
    });
  } catch (err) {
    throw await actionFailed(req, 'admin_delete_user', err, { target_user_id: targetId ?? String(req.params.id).slice(0, 20) });
  }

  const { target, chatImages } = result;
  const removed = { ...result.removed, chat_images: chatImages.length, profile_image: !!target.profile_image_url };
  await logAction(req, req.user.user_id, 'admin_delete_user', { ...targetDetails(target), removed });
  disconnectUser(target.user_id);
  await deleteProfileImage(target.profile_image_url);
  await Promise.all(chatImages.map(deleteChatImage));

  res.json({ ok: true, message: messages.success.USER_DELETED, removed });
});

module.exports = router;
