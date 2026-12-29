// Admin actions on a user account (requirements 25-27): the checks every action shares, and blocking.
// Used by routes/admin/users.js and by the report handling in routes/admin/reports.js.
const { AppError } = require('./errors');
const { logAction } = require('./logs');

const TARGET_COLUMNS = 'user_id, username, full_name, email, account_type, is_blocked, profile_image_url';

// Locks the target row (inside a transaction) and checks the admin may act on it:
// it exists, it is not the admin's own account and not another admin.
async function lockTarget(conn, adminId, targetId) {
  if (!targetId) throw new AppError(404, 'USER_NOT_FOUND');
  const [rows] = await conn.query(`SELECT ${TARGET_COLUMNS} FROM Users WHERE user_id = ? FOR UPDATE`, [targetId]);
  const target = rows[0];
  if (!target) throw new AppError(404, 'USER_NOT_FOUND');
  if (target.user_id === adminId) throw new AppError(400, 'CANNOT_MODIFY_SELF');
  if (target.account_type === 'admin') throw new AppError(403, 'CANNOT_MODIFY_ADMIN');
  return target;
}

// Sets is_blocked on a locked target. Already in that state -> 409.
async function setBlocked(conn, target, blocked) {
  if (!!target.is_blocked === blocked) throw new AppError(409, blocked ? 'ALREADY_BLOCKED' : 'NOT_BLOCKED');
  await conn.query('UPDATE Users SET is_blocked = ? WHERE user_id = ?', [blocked ? 1 : 0, target.user_id]);
}

// Logs a refused admin action (admin_action_failed) and returns the error to rethrow.
async function actionFailed(req, action, err, extra = {}) {
  if (err instanceof AppError) {
    await logAction(req, req.user.user_id, 'admin_action_failed', { action, reason: err.code, ...extra });
  }
  return err;
}

const targetDetails = (t) => ({ target_user_id: t.user_id, target_username: t.username });

module.exports = { lockTarget, setBlocked, actionFailed, targetDetails };
