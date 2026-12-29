// Rate limiters built from config.rateLimits; a hit answers 429 with a Hebrew message and can write a log row.
const { rateLimit } = require('express-rate-limit');
const pool = require('../db');
const config = require('../config');
const { errorBody } = require('../utils/errors');
const { logAction } = require('../utils/logs');

// onLimit(req, code) runs (and is awaited) before the 429 is sent, e.g. to write a log row.
function makeLimiter({ windowMinutes, max, skipSuccessful, perUser = false, code = 'TOO_MANY_REQUESTS' }, onLimit) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    skipSuccessfulRequests: skipSuccessful,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(perUser && { keyGenerator: (req) => `user:${req.user.user_id}` }),
    handler: async (req, res) => {
      if (onLimit) await onLimit(req, code);
      res.status(429).json(errorBody(code));
    },
  });
}

// onLimit for the public auth forms: one rate_limited row { area, reason }. When the form named an
// existing account (email or username in the body), the row gets that user_id.
function logLimited(area, column) {
  return async (req, code) => {
    let userId = null;
    const raw = column && typeof req.body?.[column] === 'string' ? req.body[column].trim() : '';
    if (raw) {
      try {
        const value = column === 'email' ? raw.toLowerCase() : raw;
        const [rows] = await pool.query(`SELECT user_id FROM Users WHERE ${column} = ?`, [value]);
        userId = rows[0]?.user_id ?? null;
      } catch (err) {
        console.error('[rateLimits] user lookup failed:', err.message);
      }
    }
    await logAction(req, userId, 'rate_limited', { area, reason: code });
  };
}

module.exports = {
  loginLimiter: makeLimiter(config.rateLimits.login, logLimited('login', 'email')),
  adminLoginLimiter: makeLimiter(config.rateLimits.login, logLimited('admin_login', 'username')),
  registerLimiter: makeLimiter(config.rateLimits.register, logLimited('register', null)),
  forgotPasswordLimiter: makeLimiter(config.rateLimits.forgotPassword, logLimited('forgot_password', 'email')),
  verifyEmailLimiter: makeLimiter(config.rateLimits.verifyEmail, logLimited('verify_email', null)),
  makeLimiter,
};
