// Auth middleware: requireAuth (valid token + user loaded from the DB), requireAdmin, requireRegularUser.
const pool = require('../db');
const { AppError } = require('../utils/errors');
const { verifyAuthToken } = require('../utils/tokens');
const { SELF_COLUMNS } = require('../utils/profile');

// Verifies the Bearer token, then loads the user from the DB on EVERY request,
// so a user who was blocked or deleted after logging in is rejected immediately.
// req.user is the raw row (SELF_COLUMNS); send it to the client only through toSelf().
async function requireAuth(req, res, next) {
  const match = /^Bearer (.+)$/.exec(req.get('authorization') || '');
  if (!match) throw new AppError(401, 'UNAUTHORIZED');

  let payload;
  try {
    payload = verifyAuthToken(match[1]);
  } catch {
    throw new AppError(401, 'UNAUTHORIZED');
  }

  const [rows] = await pool.query(`SELECT ${SELF_COLUMNS} FROM Users WHERE user_id = ?`, [payload.user_id]);
  const user = rows[0];
  if (!user) throw new AppError(401, 'UNAUTHORIZED');
  if (user.is_blocked) throw new AppError(403, 'BLOCKED');

  req.user = user;
  next();
}

// Use after requireAuth.
function requireAdmin(req, res, next) {
  if (req.user?.account_type !== 'admin') throw new AppError(403, 'NOT_ADMIN');
  next();
}

// Use after requireAuth. Likes and matches are only between regular users.
function requireRegularUser(req, res, next) {
  if (req.user?.account_type !== 'user') throw new AppError(403, 'NOT_ALLOWED');
  next();
}

module.exports = { requireAuth, requireAdmin, requireRegularUser };
