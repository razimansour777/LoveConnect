// Shared helpers for the admin routes (requirements 23-27, 29).
const mysql = require('mysql2');
const appConfig = require('../data/app.json');
const { AppError } = require('./errors');

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// 'YYYY-MM-DD' that is a real calendar date -> the same string, '' -> null, anything else -> throws 400.
function parseDate(value) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (s === '') return null;
  if (!DATE.test(s)) throw new AppError(400, 'INVALID_DATE_RANGE');
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new AppError(400, 'INVALID_DATE_RANGE');
  return s;
}

// ?from=&to= (F6.4 date_range) -> { from, to } (either may be null), or null when neither is given.
function parseDateRange(q) {
  const from = parseDate(q.from);
  const to = parseDate(q.to);
  if (from && to && from > to) throw new AppError(400, 'INVALID_DATE_RANGE');
  return from || to ? { from, to } : null;
}

// WHERE parts for a date range on a column: from = that day 00:00, to = the whole day included.
function dateRangeWhere(range, column = 'created_at') {
  const where = [];
  const params = [];
  if (range?.from) {
    where.push(`${column} >= ?`);
    params.push(range.from);
  }
  if (range?.to) {
    where.push(`${column} < ? + INTERVAL 1 DAY`);
    params.push(range.to);
  }
  return { where, params };
}

// The SQL shown in the admin SQL panels (show_sql in data/app.json), or undefined when it is off.
function displaySql(sql, params = []) {
  return appConfig.show_sql ? mysql.format(sql, params) : undefined;
}

// A positive integer id from a route param or query value, or null.
function toId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

module.exports = { parseDateRange, dateRangeWhere, displaySql, toId };
