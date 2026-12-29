// GET /api/admin/logs : the activity log of all users and admins (requirement 29, F6.17 filter, F6.19 output).
// ?user_id= (a user id, or 'none' for rows whose user was deleted / never known) &from=&to=&action_type=&page=
const express = require('express');
const pool = require('../../db');
const options = require('../../data/options.json');
const adminConfig = require('../../data/admin.json');
const { AppError } = require('../../utils/errors');
const { logAction } = require('../../utils/logs');
const { parseDateRange, dateRangeWhere, displaySql, toId } = require('../../utils/admin');

const router = express.Router();

const ACTION_TYPES = new Set(options.action_types.map((a) => a.value));
const NO_USER = 'none';

// user_name: the name of the user today. NULL user_id (deleted user, or a failed login with an unknown email)
// has no name; the client shows "משתמש נמחק / לא מזוהה".
const LOG_SELECT = `SELECT l.log_id, l.user_id, COALESCE(u.full_name, u.username) AS user_name, u.username,
       l.action_type, l.action_details, l.ip_address, l.created_at
FROM Activity_Logs l
LEFT JOIN Users u ON u.user_id = l.user_id`;

function parseFilters(q) {
  const rawUser = typeof q.user_id === 'string' ? q.user_id.trim() : '';
  let userId = null;
  if (rawUser === NO_USER) userId = NO_USER;
  else if (rawUser) {
    userId = toId(rawUser);
    if (!userId) throw new AppError(400, 'BAD_REQUEST');
  }
  const actionType = typeof q.action_type === 'string' && q.action_type.trim() ? q.action_type.trim() : null;
  if (actionType && !ACTION_TYPES.has(actionType)) throw new AppError(400, 'INVALID_ACTION_TYPE');
  const range = parseDateRange(q);
  const pageText = typeof q.page === 'string' && q.page ? q.page : '1';
  if (!/^\d+$/.test(pageText) || Number(pageText) < 1) throw new AppError(400, 'INVALID_PAGE');
  return { user_id: userId, action_type: actionType, from: range?.from ?? null, to: range?.to ?? null, page: Number(pageText) };
}

function buildWhere(f) {
  const { where, params } = dateRangeWhere(f, 'l.created_at');
  if (f.user_id === NO_USER) where.push('l.user_id IS NULL');
  else if (f.user_id) {
    where.push('l.user_id = ?');
    params.push(f.user_id);
  }
  if (f.action_type) {
    where.push('l.action_type = ?');
    params.push(f.action_type);
  }
  return { whereSql: where.length ? `\nWHERE ${where.join('\n  AND ')}` : '', params };
}

const parseDetails = (text) => {
  if (text == null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

router.get('/', async (req, res) => {
  const f = parseFilters(req.query);
  const { page, ...filters } = f;
  const pageSize = adminConfig.logs_page_size;

  // Logged first, so this view's own row is already in the table when the page and the SQL panel count it.
  await logAction(req, req.user.user_id, 'admin_view_logs', { filters, page });

  const { whereSql, params } = buildWhere(f);
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM Activity_Logs l${whereSql}`, params);
  const orderBy = '\nORDER BY l.created_at DESC, l.log_id DESC';
  const [rows] = await pool.query(`${LOG_SELECT}${whereSql}${orderBy}\nLIMIT ? OFFSET ?`, [
    ...params,
    pageSize,
    (page - 1) * pageSize,
  ]);
  const [users] = await pool.query('SELECT user_id, full_name, username FROM Users ORDER BY user_id');

  res.json({
    ok: true,
    filters,
    page,
    page_size: pageSize,
    total,
    total_pages: Math.ceil(total / pageSize),
    logs: rows.map((r) => ({ ...r, action_details: parseDetails(r.action_details) })),
    users,
    sql: displaySql(`${LOG_SELECT}${whereSql}${orderBy};`, params),
  });
});

module.exports = router;
