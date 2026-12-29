// Matches (requirement 15): all of the logged-in user's rows in Matches, newest first.
const express = require('express');
const mysql = require('mysql2');
const pool = require('../db');
const appConfig = require('../data/app.json');
const { logAction } = require('../utils/logs');
const { profileColumns, toProfile } = require('../utils/profile');
const { requireAuth, requireRegularUser } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireRegularUser);

// GET /api/matches -> { ok, total, matches: [{ match_id, created_at, user }], sql? }
// Every row of Matches where I am user1_id or user2_id. If the other user was blocked later the row
// is still listed (so the list always equals the table), as an unavailable user.
router.get('/', async (req, res) => {
  const me = req.user.user_id;
  const [rows] = await pool.query(
    `SELECT m.match_id, m.created_at AS matched_at, u.is_blocked AS other_blocked, ${profileColumns('u')}
     FROM Matches m
     JOIN Users u ON u.user_id = IF(m.user1_id = ?, m.user2_id, m.user1_id)
     WHERE m.user1_id = ? OR m.user2_id = ?
     ORDER BY m.created_at DESC, m.match_id DESC`,
    [me, me, me]
  );

  const matches = rows.map((r) => ({
    match_id: r.match_id,
    created_at: r.matched_at,
    user: r.other_blocked ? { user_id: r.user_id, unavailable: true } : toProfile(r),
  }));

  await logAction(req, me, 'view_matches', { total: matches.length });

  const body = { ok: true, total: matches.length, matches };
  if (appConfig.show_sql) {
    body.sql = mysql.format(
      'SELECT * FROM Matches\nWHERE user1_id = ? OR user2_id = ?\nORDER BY created_at DESC, match_id DESC;',
      [me, me]
    );
  }
  res.json(body);
});

module.exports = router;
