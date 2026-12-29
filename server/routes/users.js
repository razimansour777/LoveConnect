// /api/users/:id: another user's public profile (logged as view_profile).
const express = require('express');
const pool = require('../db');
const { AppError } = require('../utils/errors');
const { logAction } = require('../utils/logs');
const { PROFILE_COLUMNS, toProfile } = require('../utils/profile');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// GET /api/users/:id -> { ok, profile }  (public fields only)
// Blocked users and admin accounts are not public profiles: 404.
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(404, 'PROFILE_NOT_FOUND');

  const [rows] = await pool.query(
    `SELECT ${PROFILE_COLUMNS} FROM Users WHERE user_id = ? AND is_blocked = 0 AND account_type = 'user'`,
    [id]
  );
  if (!rows[0]) throw new AppError(404, 'PROFILE_NOT_FOUND');

  await logAction(req, req.user.user_id, 'view_profile', { profile_id: id, own: id === req.user.user_id });
  res.json({ ok: true, profile: toProfile(rows[0]) });
});

module.exports = router;
