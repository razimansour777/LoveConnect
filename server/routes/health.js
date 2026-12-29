// /api/health: server and database status for the /status page.
const express = require('express');
const pool = require('../db');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT COUNT(*) AS count FROM Users');
    res.json({ ok: true, db: true, users: rows[0].count });
  } catch (err) {
    res.status(503).json({ ok: false, db: false, error: err.code || err.message });
  }
});

module.exports = router;
