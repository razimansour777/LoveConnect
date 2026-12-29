// inTransaction(): runs a function inside one database transaction.
const pool = require('../db');

// Runs fn(conn) inside one transaction on its own connection: commit on success, rollback on any error.
async function inTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { inTransaction };
