// Reporting a user (requirement 28, UC-006). The admin handles reports later (requirement 27).
// Reporting does not change matches or chats, and the reported user is never notified.
const express = require('express');
const pool = require('../db');
const config = require('../config');
const messages = require('../data/messages.json');
const searchConfig = require('../data/search.json');
const { AppError } = require('../utils/errors');
const { logAction } = require('../utils/logs');
const { prepareReport, OPEN_STATUSES } = require('../utils/reports');
const { requireAuth, requireRegularUser } = require('../middleware/auth');
const { makeLimiter } = require('../middleware/rateLimits');
const { inTransaction } = require('../utils/transaction');

const router = express.Router();
router.use(requireAuth, requireRegularUser);

const REPORT_COLUMNS = 'report_id, reporter_id, reported_id, reason, status, created_at';

// Logs report_failed (never the free text) and returns the AppError to throw.
async function failed(req, status, code) {
  const raw = req.body?.reported_id;
  const reportedId = raw == null ? null : Number.isInteger(raw) ? raw : String(raw).slice(0, 20);
  await logAction(req, req.user.user_id, 'report_failed', { reported_id: reportedId, reason: code });
  return new AppError(status, code);
}

const reportLimiter = makeLimiter(config.rateLimits.reports, (req, code) => failed(req, 429, code));

// POST /api/reports  { reported_id, reason, details? }
//   -> 201 { ok, message, report: { report_id, reporter_id, reported_id, reason, status, created_at } }
// reason is a value from options.report_reasons; stored as "<value>" or "<value>: <details>".
router.post('/', reportLimiter, async (req, res) => {
  const me = req.user.user_id;
  const reportedId = Number(req.body?.reported_id);
  if (!Number.isInteger(reportedId) || reportedId <= 0) throw await failed(req, 404, 'PROFILE_NOT_FOUND');
  if (reportedId === me) throw await failed(req, 400, 'CANNOT_REPORT_SELF');

  const prepared = prepareReport(req.body?.reason, req.body?.details);
  if (prepared.code) throw await failed(req, 400, prepared.code);

  let report;
  try {
    report = await inTransaction(async (conn) => {
      // Lock both users in a fixed order: two quick submits by the same reporter are serialized here,
      // so the second one always sees the first one's open report (Reports has no UNIQUE key).
      const [users] = await conn.query(
        'SELECT user_id, account_type, is_blocked FROM Users WHERE user_id IN (?, ?) ORDER BY user_id FOR UPDATE',
        [me, reportedId]
      );
      const target = users.find((u) => u.user_id === reportedId);
      // Admins and blocked users are not public profiles: same 404 as GET /api/users/:id.
      if (!target || target.account_type !== 'user' || target.is_blocked) throw new AppError(404, 'PROFILE_NOT_FOUND');

      const [open] = await conn.query(
        'SELECT report_id FROM Reports WHERE reporter_id = ? AND reported_id = ? AND status IN (?) LIMIT 1',
        [me, reportedId, OPEN_STATUSES]
      );
      if (open.length) throw new AppError(409, 'ALREADY_REPORTED');

      const [ins] = await conn.query('INSERT INTO Reports (reporter_id, reported_id, reason) VALUES (?, ?, ?)', [
        me,
        reportedId,
        prepared.reason,
      ]);
      const [[row]] = await conn.query(`SELECT ${REPORT_COLUMNS} FROM Reports WHERE report_id = ?`, [ins.insertId]);
      return row;
    });
  } catch (err) {
    if (err instanceof AppError) throw await failed(req, err.status, err.code);
    throw err;
  }

  await logAction(req, me, 'report_user', {
    report_id: report.report_id,
    reported_id: reportedId,
    reason: prepared.value,
    has_details: prepared.detailsLength > 0,
    details_length: prepared.detailsLength,
  });
  res.status(201).json({ ok: true, message: messages.success.REPORT_SENT, report });
});

// GET /api/reports/status?ids=4,11 -> { ok, reported: [11] }
// The users among ids that I have an open report on (for "כבר דיווחת" on the buttons). Not logged.
router.get('/status', async (req, res) => {
  const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
  const ids = [...new Set(raw.split(',').filter(Boolean).map(Number))];
  if (!ids.length || ids.length > searchConfig.page_size * 4 || !ids.every((n) => Number.isInteger(n) && n > 0)) {
    throw new AppError(400, 'BAD_REQUEST');
  }
  const [rows] = await pool.query(
    'SELECT DISTINCT reported_id FROM Reports WHERE reporter_id = ? AND reported_id IN (?) AND status IN (?)',
    [req.user.user_id, ids, OPEN_STATUSES]
  );
  res.json({ ok: true, reported: rows.map((r) => r.reported_id) });
});

module.exports = router;
