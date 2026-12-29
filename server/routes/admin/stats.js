// GET /api/admin/stats?from=&to= : the admin dashboard (requirement 23, UC-009, F6.4).
// Every number is one COUNT(*) query; the exact SQL is returned next to it (show_sql) for phpMyAdmin.
// Each query is built with mysql.format (values escaped) and that same string is what runs.
const express = require('express');
const mysql = require('mysql2');
const pool = require('../../db');
const appConfig = require('../../data/app.json');
const { logAction } = require('../../utils/logs');
const { onlineUserIds } = require('../../utils/notify');
const { OPEN_STATUSES } = require('../../utils/reports');
const { parseDateRange, dateRangeWhere } = require('../../utils/admin');

const router = express.Router();

// Main tiles. total_users is the whole Users table, so it equals COUNT(*) in phpMyAdmin.
const TOTALS = [
  { key: 'total_users', sql: 'SELECT COUNT(*) AS value FROM Users;' },
  {
    key: 'messages_today',
    sql: 'SELECT COUNT(*) AS value FROM Messages\nWHERE created_at >= CURDATE() AND created_at < CURDATE() + INTERVAL 1 DAY;',
  },
  { key: 'matches', sql: 'SELECT COUNT(*) AS value FROM Matches;' },
  { key: 'blocked_users', sql: 'SELECT COUNT(*) AS value FROM Users WHERE is_blocked = 1;' },
  { key: 'open_reports', sql: mysql.format('SELECT COUNT(*) AS value FROM Reports WHERE status IN (?);', [OPEN_STATUSES]) },
];

// Date-filtered tiles (UC-009): rows created inside the range, per table.
const RANGE_TABLES = [
  { key: 'users', table: 'Users' },
  { key: 'matches', table: 'Matches' },
  { key: 'messages', table: 'Messages' },
];

const count = async (sql) => Number((await pool.query(sql))[0][0].value);
const withSql = (value, sql) => (appConfig.show_sql ? { value, sql } : { value });

// Regular, unblocked users with a live socket right now (admins never open one in the client).
async function countOnline() {
  const ids = onlineUserIds();
  if (!ids.length) return 0;
  return count(
    mysql.format("SELECT COUNT(*) AS value FROM Users WHERE user_id IN (?) AND account_type = 'user' AND is_blocked = 0", [ids])
  );
}

router.get('/stats', async (req, res) => {
  const range = parseDateRange(req.query);

  const totals = Object.fromEntries(
    await Promise.all(TOTALS.map(async (t) => [t.key, withSql(await count(t.sql), t.sql)]))
  );
  const [[split]] = await pool.query(
    "SELECT SUM(account_type = 'admin') AS admins, SUM(account_type = 'user') AS regular_users FROM Users"
  );
  const online = await countOnline();

  let rangeResult = null;
  if (range) {
    const { where, params } = dateRangeWhere(range);
    const items = Object.fromEntries(
      await Promise.all(
        RANGE_TABLES.map(async (t) => {
          const sql = mysql.format(`SELECT COUNT(*) AS value FROM ${t.table}\nWHERE ${where.join(' AND ')};`, params);
          return [t.key, withSql(await count(sql), sql)];
        })
      )
    );
    rangeResult = { ...range, items, no_data: Object.values(items).every((i) => i.value === 0) };
  }

  await logAction(req, req.user.user_id, 'admin_view_dashboard', { range });

  res.json({
    ok: true,
    totals,
    breakdown: { admins: Number(split.admins) || 0, regular_users: Number(split.regular_users) || 0 },
    online_users: { value: online },
    range: rangeResult,
  });
});

module.exports = router;
