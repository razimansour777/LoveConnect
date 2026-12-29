// logAction(): writes one Activity_Logs row (requirement 29).
const pool = require('../db');
const options = require('../data/options.json');

const ACTION_TYPES = new Set(options.action_types.map((a) => a.value));

// Writes one Activity_Logs row. Never throws: a failed log must not break the request.
// details may be a string or a small object (stored as JSON). Never pass passwords or tokens.
async function logAction(req, userId, actionType, details = null) {
  try {
    if (!ACTION_TYPES.has(actionType)) {
      console.error(`[logs] unknown action_type "${actionType}" (add it to data/options.json)`);
      return;
    }
    const text = details == null ? null : typeof details === 'string' ? details : JSON.stringify(details);
    const ip = req?.ip ? String(req.ip).slice(0, 45) : null;
    await pool.query(
      'INSERT INTO Activity_Logs (user_id, action_type, action_details, ip_address) VALUES (?, ?, ?, ?)',
      [userId ?? null, actionType, text, ip]
    );
  } catch (err) {
    console.error('[logs] failed to write log:', err.message);
  }
}

module.exports = { logAction };
