// /api/admin: admin-only access check and rate limits, then the stats, users, reports and logs routes.
const express = require('express');
const config = require('../../config');
const { requireAuth, requireAdmin } = require('../../middleware/auth');
const { makeLimiter } = require('../../middleware/rateLimits');
const { logAction } = require('../../utils/logs');

const router = express.Router();

// Every /api/admin route: valid token, user loaded from DB, not blocked, account_type='admin'.
// A logged-in regular user who tries is rejected with 403 NOT_ADMIN and logged.
router.use(requireAuth, async (req, res, next) => {
  if (req.user.account_type !== 'admin') {
    await logAction(req, req.user.user_id, 'admin_access_denied', { path: req.originalUrl });
  }
  next();
}, requireAdmin);

// Rate limits per admin (config.rateLimits): one for GETs, a stricter one for changes. A hit is logged.
const onLimit = (req, code) =>
  logAction(req, req.user.user_id, 'admin_action_failed', { reason: code, method: req.method, path: req.originalUrl });
const readLimiter = makeLimiter(config.rateLimits.adminReads, onLimit);
const actionLimiter = makeLimiter(config.rateLimits.adminActions, onLimit);
router.use((req, res, next) => (req.method === 'GET' ? readLimiter : actionLimiter)(req, res, next));

router.use(require('./stats'));
router.use('/users', require('./users'));
router.use('/reports', require('./reports'));
router.use('/logs', require('./logs'));

module.exports = router;
