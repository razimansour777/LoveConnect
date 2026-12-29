// User reports (requirement 28): reason checks and the stored reason text.
// Used by routes/reports.js and by seed.js, so seeded reports follow the same rules.
const options = require('../data/options.json');
const rules = require('../data/validation.json');

const REASONS = new Set(options.report_reasons.map((r) => r.value));
const STATUSES = new Set(options.report_statuses.map((s) => s.value));
// Statuses that still count as "being handled": a reporter cannot open a second report meanwhile.
const OPEN_STATUSES = options.report_statuses.filter((s) => s.is_open).map((s) => s.value);
const REASON_MAX = 255; // Reports.reason VARCHAR(255)

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f]/g;
const clean = (s) => s.replace(/\r\n?/g, '\n').replace(CONTROL, '').trim();

// (reason, details) from the client -> { reason, value, detailsLength } or { code }.
// reason must be a value from options.report_reasons. details is optional free text,
// required for the reasons in validation.report.details_required_for.
// Stored as "<value>" or "<value>: <details>".
function prepareReport(rawReason, rawDetails) {
  if (rawReason == null || (typeof rawReason === 'string' && !rawReason.trim())) return { code: 'EMPTY_REPORT_REASON' };
  if (typeof rawReason !== 'string' || !REASONS.has(rawReason.trim())) return { code: 'INVALID_REPORT_REASON' };
  if (rawDetails != null && typeof rawDetails !== 'string') return { code: 'BAD_REQUEST' };

  const value = rawReason.trim();
  const details = rawDetails ? clean(rawDetails) : '';
  const detailsLength = [...details].length;
  if (!details && rules.report.details_required_for.includes(value)) return { code: 'EMPTY_REPORT_REASON' };
  if (detailsLength > rules.report.details_max_length) return { code: 'REPORT_DETAILS_TOO_LONG' };

  const reason = details ? `${value}: ${details}` : value;
  if ([...reason].length > REASON_MAX) return { code: 'REPORT_DETAILS_TOO_LONG' };
  return { reason, value, detailsLength };
}

// The inverse of prepareReport: stored reason -> { value, details }. A reason that does not start with a
// known value (should not happen) comes back whole as the value.
function parseReason(reason) {
  const text = reason || '';
  for (const value of REASONS) {
    if (text === value) return { value, details: '' };
    if (text.startsWith(`${value}: `)) return { value, details: text.slice(value.length + 2) };
  }
  return { value: text, details: '' };
}

// The admin's notes when handling a report (requirement 27) -> { notes } (null when empty) or { code }.
// Required when the report is closed (resolved / dismissed).
function prepareAdminNotes(raw, closing) {
  if (raw != null && typeof raw !== 'string') return { code: 'BAD_REQUEST' };
  const notes = raw ? clean(raw) : '';
  if (!notes && closing) return { code: 'ADMIN_NOTES_REQUIRED' };
  if ([...notes].length > rules.report.admin_notes_max_length) return { code: 'ADMIN_NOTES_TOO_LONG' };
  return { notes: notes || null };
}

module.exports = { prepareReport, parseReason, prepareAdminNotes, OPEN_STATUSES, STATUSES, REASONS };
