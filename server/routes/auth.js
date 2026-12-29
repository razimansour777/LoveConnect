// /api/auth: register, login (user and admin), me, logout, forgot / reset password and email verification.
const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../db');
const config = require('../config');
const messages = require('../data/messages.json');
const { AppError } = require('../utils/errors');
const { logAction } = require('../utils/logs');
const { sendTemplate } = require('../utils/mailer');
const {
  signAuthToken,
  signResetToken,
  peekResetUserId,
  verifyResetToken,
  signVerifyToken,
  verifyVerifyToken,
} = require('../utils/tokens');
const v = require('../utils/validation');
const { requireAuth } = require('../middleware/auth');
const { SELF_COLUMNS, toSelf } = require('../utils/profile');
const {
  loginLimiter,
  adminLoginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
  verifyEmailLimiter,
} = require('../middleware/rateLimits');

const router = express.Router();

// Compared against when the email is unknown, so both cases take about the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', config.bcryptRounds);

const normEmail = (s) => String(s).trim().toLowerCase();

// POST /api/auth/register  -> 201 { ok, message, user }  (does NOT log the user in)
router.post('/register', registerLimiter, async (req, res) => {
  const { full_name, username, email, gender, password, confirm_password, terms } = req.body || {};

  if (!v.isFilled(full_name, username, email, gender, password, confirm_password)) {
    throw new AppError(400, 'MISSING_FIELDS');
  }
  const cleanEmail = normEmail(email);
  const cleanUsername = username.trim();
  const cleanName = full_name.trim();

  if (!v.isEmail(cleanEmail)) throw new AppError(400, 'INVALID_EMAIL');
  if (!v.isFullName(cleanName)) throw new AppError(400, 'INVALID_FULL_NAME');
  if (!v.isUsername(cleanUsername)) throw new AppError(400, 'INVALID_USERNAME');
  if (!v.isGender(gender)) throw new AppError(400, 'INVALID_GENDER');
  if (!v.isStrongPassword(password)) throw new AppError(400, 'WEAK_PASSWORD');
  if (password !== confirm_password) throw new AppError(400, 'PASSWORDS_MISMATCH');
  if (terms !== true) throw new AppError(400, 'TERMS_NOT_ACCEPTED');

  // Uniqueness check before saving (username comparison is case-insensitive via the collation).
  const [existing] = await pool.query('SELECT email, username FROM Users WHERE email = ? OR username = ?', [
    cleanEmail,
    cleanUsername,
  ]);
  if (existing.some((u) => u.email.toLowerCase() === cleanEmail)) throw new AppError(409, 'EMAIL_TAKEN');
  if (existing.length) throw new AppError(409, 'USERNAME_TAKEN');

  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
  let userId;
  try {
    const [result] = await pool.query(
      'INSERT INTO Users (email, username, password_hash, full_name, gender) VALUES (?, ?, ?, ?, ?)',
      [cleanEmail, cleanUsername, passwordHash, cleanName, gender]
    );
    userId = result.insertId;
  } catch (err) {
    // Two registrations at the same moment: the UNIQUE index catches the second one.
    if (err.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, /email/i.test(err.message) ? 'EMAIL_TAKEN' : 'USERNAME_TAKEN');
    }
    throw err;
  }

  await logAction(req, userId, 'register', { username: cleanUsername });

  // Welcome email with the verification link: fire and forget, never blocks registration or login.
  const verifyLink = `${config.clientUrl}/verify-email?token=${encodeURIComponent(signVerifyToken(userId, cleanEmail))}`;
  sendTemplate('welcome', cleanEmail, { name: cleanName, username: cleanUsername }, verifyLink);

  const [rows] = await pool.query(`SELECT ${SELF_COLUMNS} FROM Users WHERE user_id = ?`, [userId]);
  res.status(201).json({ ok: true, message: messages.success.REGISTERED, user: toSelf(rows[0]) });
});

// POST /api/auth/login  { email, password, remember } -> { ok, token, user }
// Admin accounts may log in here too; the client sends them to /admin.
router.post('/login', loginLimiter, async (req, res) => {
  const { email, password, remember } = req.body || {};
  if (!v.isFilled(email, password)) throw new AppError(400, 'MISSING_FIELDS');
  const cleanEmail = normEmail(email);
  if (!v.isEmail(cleanEmail)) throw new AppError(400, 'INVALID_EMAIL');

  const [rows] = await pool.query('SELECT * FROM Users WHERE email = ?', [cleanEmail]);
  const user = rows[0];
  const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

  if (!user || !passwordOk) {
    await logAction(req, user?.user_id, 'login_failed', { email: cleanEmail });
    throw new AppError(401, 'BAD_CREDENTIALS');
  }
  if (user.is_blocked) {
    await logAction(req, user.user_id, 'login_blocked', { email: cleanEmail });
    throw new AppError(403, 'BLOCKED');
  }

  await pool.query('UPDATE Users SET last_login = NOW() WHERE user_id = ?', [user.user_id]);
  await logAction(req, user.user_id, 'login', { account_type: user.account_type, remember: !!remember });

  const [fresh] = await pool.query(`SELECT ${SELF_COLUMNS} FROM Users WHERE user_id = ?`, [user.user_id]);
  res.json({ ok: true, token: signAuthToken(user.user_id, !!remember), user: toSelf(fresh[0]) });
});

// POST /api/auth/admin-login  { username, password } -> { ok, token, user }
// Separate admin entrance (requirement 22): only account_type='admin' and not blocked.
router.post('/admin-login', adminLoginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (!v.isFilled(username, password)) throw new AppError(400, 'MISSING_FIELDS');
  const cleanUsername = username.trim();

  const [rows] = await pool.query('SELECT * FROM Users WHERE username = ?', [cleanUsername]);
  const user = rows[0];
  const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

  if (!user || !passwordOk) {
    await logAction(req, user?.user_id, 'login_failed', { username: cleanUsername, area: 'admin' });
    throw new AppError(401, 'BAD_ADMIN_CREDENTIALS');
  }
  if (user.account_type !== 'admin') {
    await logAction(req, user.user_id, 'admin_access_denied', { username: user.username, area: 'admin-login' });
    throw new AppError(403, 'NOT_ADMIN');
  }
  if (user.is_blocked) {
    await logAction(req, user.user_id, 'login_blocked', { username: user.username, area: 'admin' });
    throw new AppError(403, 'BLOCKED');
  }

  await pool.query('UPDATE Users SET last_login = NOW() WHERE user_id = ?', [user.user_id]);
  await logAction(req, user.user_id, 'admin_login', { username: user.username });

  const [fresh] = await pool.query(`SELECT ${SELF_COLUMNS} FROM Users WHERE user_id = ?`, [user.user_id]);
  res.json({ ok: true, token: signAuthToken(user.user_id, false), user: toSelf(fresh[0]) });
});

// POST /api/auth/logout  { area?: 'user' | 'admin' } -> { ok, message }
router.post('/logout', requireAuth, async (req, res) => {
  const area = req.body?.area === 'admin' ? 'admin' : 'user';
  await logAction(req, req.user.user_id, 'logout', { area });
  res.json({ ok: true, message: messages.success.LOGGED_OUT });
});

// POST /api/auth/forgot-password  { email } -> always the same { ok, message }
router.post('/forgot-password', forgotPasswordLimiter, async (req, res) => {
  const { email } = req.body || {};
  if (!v.isFilled(email)) throw new AppError(400, 'MISSING_FIELDS');
  const cleanEmail = normEmail(email);
  if (!v.isEmail(cleanEmail)) throw new AppError(400, 'INVALID_EMAIL');

  const [rows] = await pool.query('SELECT user_id, full_name, username, password_hash FROM Users WHERE email = ?', [
    cleanEmail,
  ]);
  const user = rows[0];
  await logAction(req, user?.user_id, 'password_reset_request', { email: cleanEmail, found: !!user });

  if (user) {
    const token = signResetToken(user.user_id, user.password_hash);
    const link = `${config.clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
    // Not awaited: the response time must not reveal whether the email exists.
    sendTemplate('reset', cleanEmail, { name: user.full_name || user.username }, link);
  }

  res.json({ ok: true, message: messages.success.RESET_REQUESTED });
});

// POST /api/auth/reset-password  { token, password, confirm_password } -> { ok, message }
// The token is signed with JWT_SECRET + the current password_hash, so it works only once.
// Logs password_reset_failed (never the token or the password) and returns the error to throw.
async function resetFailed(req, userId, code) {
  await logAction(req, userId, 'password_reset_failed', { reason: code });
  return new AppError(400, code);
}

router.post('/reset-password', async (req, res) => {
  const { token, password, confirm_password } = req.body || {};
  if (!v.isFilled(token)) throw await resetFailed(req, null, 'INVALID_TOKEN');

  const userId = peekResetUserId(token);
  if (!userId) throw await resetFailed(req, null, 'INVALID_TOKEN');
  const [rows] = await pool.query('SELECT user_id, password_hash FROM Users WHERE user_id = ?', [userId]);
  const user = rows[0];
  if (!user) throw await resetFailed(req, null, 'INVALID_TOKEN');
  try {
    verifyResetToken(token, user.password_hash);
  } catch {
    throw await resetFailed(req, user.user_id, 'INVALID_TOKEN');
  }

  if (!v.isFilled(password, confirm_password)) throw await resetFailed(req, user.user_id, 'MISSING_FIELDS');
  if (!v.isStrongPassword(password)) throw await resetFailed(req, user.user_id, 'WEAK_PASSWORD');
  if (password !== confirm_password) throw await resetFailed(req, user.user_id, 'PASSWORDS_MISMATCH');

  const newHash = await bcrypt.hash(password, config.bcryptRounds);
  // "AND password_hash = ?" makes two parallel uses of the same link impossible.
  const [result] = await pool.query('UPDATE Users SET password_hash = ? WHERE user_id = ? AND password_hash = ?', [
    newHash,
    user.user_id,
    user.password_hash,
  ]);
  if (result.affectedRows !== 1) throw await resetFailed(req, user.user_id, 'INVALID_TOKEN');

  await logAction(req, user.user_id, 'password_reset');
  res.json({ ok: true, message: messages.success.PASSWORD_RESET });
});

// POST /api/auth/verify-email  { token } -> { ok, message, already }  (UC-001: the link in the welcome email)
// No schema change: the verify_email row in Activity_Logs IS the "verified" state, so a second use of the
// same link answers "already verified" instead of writing another row. Login never depends on it.
router.post('/verify-email', verifyEmailLimiter, async (req, res) => {
  const token = req.body?.token;
  let payload;
  try {
    if (typeof token !== 'string' || !token) throw new Error('no token');
    payload = verifyVerifyToken(token);
  } catch {
    throw new AppError(400, 'INVALID_VERIFY_TOKEN');
  }
  const [rows] = await pool.query('SELECT user_id, email FROM Users WHERE user_id = ?', [payload.user_id]);
  const user = rows[0];
  if (!user || user.email !== payload.email) throw new AppError(400, 'INVALID_VERIFY_TOKEN');

  const [done] = await pool.query(
    "SELECT log_id FROM Activity_Logs WHERE user_id = ? AND action_type = 'verify_email' LIMIT 1",
    [user.user_id]
  );
  if (done.length) return res.json({ ok: true, already: true, message: messages.success.EMAIL_ALREADY_VERIFIED });

  await logAction(req, user.user_id, 'verify_email', { email: user.email });
  res.json({ ok: true, already: false, message: messages.success.EMAIL_VERIFIED });
});

// GET /api/auth/me -> { ok, user }   (403 BLOCKED if the user was blocked after logging in)
router.get('/me', requireAuth, (req, res) => {
  res.json({ ok: true, user: toSelf(req.user) });
});

module.exports = router;
