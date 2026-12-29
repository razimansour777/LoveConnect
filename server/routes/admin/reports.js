// /api/admin/reports : the admin handles user reports (requirement 27, UC-008, F6.13).
// open / reviewing are still open (options.report_statuses is_open); resolved / dismissed are closed and read-only.
const express = require('express');
const pool = require('../../db');
const options = require('../../data/options.json');
const messages = require('../../data/messages.json');
const { AppError } = require('../../utils/errors');
const { logAction } = require('../../utils/logs');
const { disconnectUser } = require('../../utils/notify');
const { displaySql, toId } = require('../../utils/admin');
const { inTransaction } = require('../../utils/transaction');
const { lockTarget, setBlocked, actionFailed, targetDetails } = require('../../utils/adminUsers');
const { OPEN_STATUSES, STATUSES, parseReason, prepareAdminNotes } = require('../../utils/reports');

const router = express.Router();

// ?status= : 'pending' (every open status, the default), 'all', or one status value.
const PENDING = 'pending';
const ALL = 'all';
const CLOSED_STATUSES = options.report_statuses.filter((s) => !s.is_open).map((s) => s.value);

const REPORT_SELECT = `SELECT r.report_id, r.reason, r.status, r.admin_notes, r.created_at, r.resolved_at,
       r.reporter_id, a.username AS reporter_username, a.full_name AS reporter_name,
       r.reported_id, b.username AS reported_username, b.full_name AS reported_name, b.is_blocked AS reported_blocked
FROM Reports r
JOIN Users a ON a.user_id = r.reporter_id
JOIN Users b ON b.user_id = r.reported_id`;

// How many reports the reported user has in total and how many are still open (shown on the details page).
async function reportedCounts(reportedId) {
  const [[n]] = await pool.query(
    'SELECT COUNT(*) AS total, SUM(status IN (?)) AS still_open FROM Reports WHERE reported_id = ?',
    [OPEN_STATUSES, reportedId]
  );
  return { total: Number(n.total), open: Number(n.still_open) || 0 };
}

function toReport(row) {
  const { value, details } = parseReason(row.reason);
  return {
    ...row,
    reported_blocked: !!row.reported_blocked,
    reason_value: value,
    reason_details: details,
    is_open: OPEN_STATUSES.includes(row.status),
  };
}

// GET /api/admin/reports?status= -> { ok, status, reports, counts: { open: n, ... }, sql }
router.get('/', async (req, res) => {
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : PENDING;
  if (status !== PENDING && status !== ALL && !STATUSES.has(status)) throw new AppError(400, 'INVALID_REPORT_STATUS');

  const statuses = status === PENDING ? OPEN_STATUSES : status === ALL ? null : [status];
  const where = statuses ? '\nWHERE r.status IN (?)' : '';
  const params = statuses ? [statuses] : [];
  const sql = `${REPORT_SELECT}${where}\nORDER BY r.created_at DESC, r.report_id DESC`;
  const [rows] = await pool.query(sql, params);
  const [countRows] = await pool.query('SELECT status, COUNT(*) AS n FROM Reports GROUP BY status');
  const counts = Object.fromEntries(options.report_statuses.map((s) => [s.value, 0]));
  for (const c of countRows) counts[c.status] = Number(c.n);

  await logAction(req, req.user.user_id, 'admin_view_reports', { status, shown: rows.length });
  res.json({ ok: true, status, reports: rows.map(toReport), counts, sql: displaySql(`${sql};`, params) });
});

// GET /api/admin/reports/:id -> { ok, report } with how many reports the reported user has in total / still open.
router.get('/:id', async (req, res) => {
  const id = toId(req.params.id);
  if (!id) throw new AppError(404, 'REPORT_NOT_FOUND');
  const [rows] = await pool.query(`${REPORT_SELECT}\nWHERE r.report_id = ?`, [id]);
  if (!rows[0]) throw new AppError(404, 'REPORT_NOT_FOUND');
  const report = toReport(rows[0]);
  report.reported_reports = await reportedCounts(report.reported_id);

  await logAction(req, req.user.user_id, 'admin_view_reports', { report_id: id });
  res.json({ ok: true, report, sql: displaySql('SELECT * FROM Reports WHERE report_id = ?;', [id]) });
});

// PATCH /api/admin/reports/:id  { status, admin_notes, block_user? }  -> { ok, message, report, blocked_user }
//   reviewing : still open, notes optional.
//   resolved  : the report is approved; block_user: true also blocks the reported user in the same transaction.
//   dismissed : the report is rejected.
// Closing (resolved / dismissed) needs admin_notes and sets resolved_at. A closed report cannot change (409).
router.patch('/:id', async (req, res) => {
  const id = toId(req.params.id);
  const status = req.body?.status;
  const blockUser = req.body?.block_user === true;
  let result;
  try {
    if (!id) throw new AppError(404, 'REPORT_NOT_FOUND');
    if (typeof status !== 'string' || !STATUSES.has(status) || status === 'open') {
      throw new AppError(400, 'INVALID_REPORT_STATUS');
    }
    if (blockUser && status !== 'resolved') throw new AppError(400, 'BAD_REQUEST');
    const closing = CLOSED_STATUSES.includes(status);
    const prepared = prepareAdminNotes(req.body?.admin_notes, closing);
    if (prepared.code) throw new AppError(400, prepared.code);

    result = await inTransaction(async (conn) => {
      const [rows] = await conn.query('SELECT report_id, reported_id, status FROM Reports WHERE report_id = ? FOR UPDATE', [id]);
      const report = rows[0];
      if (!report) throw new AppError(404, 'REPORT_NOT_FOUND');
      if (!OPEN_STATUSES.includes(report.status)) throw new AppError(409, 'REPORT_ALREADY_HANDLED');

      let blocked = null;
      if (blockUser) {
        const target = await lockTarget(conn, req.user.user_id, report.reported_id);
        if (!target.is_blocked) {
          await setBlocked(conn, target, true);
          blocked = target;
        }
      }
      await conn.query(
        `UPDATE Reports SET status = ?, admin_notes = COALESCE(?, admin_notes), resolved_at = ${closing ? 'NOW()' : 'NULL'}
         WHERE report_id = ?`,
        [status, prepared.notes, id]
      );
      return { from: report.status, blocked, notesLength: prepared.notes ? [...prepared.notes].length : 0 };
    });
  } catch (err) {
    throw await actionFailed(req, 'admin_update_report', err, { report_id: id ?? String(req.params.id).slice(0, 20), status });
  }

  await logAction(req, req.user.user_id, 'admin_update_report', {
    report_id: id,
    from: result.from,
    to: status,
    block_user: blockUser,
    blocked_user: !!result.blocked,
    notes_length: result.notesLength,
  });
  if (result.blocked) {
    await logAction(req, req.user.user_id, 'admin_block_user', { ...targetDetails(result.blocked), report_id: id });
    disconnectUser(result.blocked.user_id);
  }

  const [rows] = await pool.query(`${REPORT_SELECT}\nWHERE r.report_id = ?`, [id]);
  const report = toReport(rows[0]);
  report.reported_reports = await reportedCounts(report.reported_id); // so the page's counts update
  res.json({
    ok: true,
    message: messages.success[status === 'reviewing' ? 'REPORT_REVIEWING' : 'REPORT_HANDLED'],
    report,
    blocked_user: !!result.blocked,
  });
});

module.exports = router;
