// GET /api/search: list potential users by age, gender, location and interests (requirements 10-11).
// The filter is ONE plain SQL WHERE clause, so the supervisor can run the same query in phpMyAdmin.
const express = require('express');
const mysql = require('mysql2');
const pool = require('../db');
const options = require('../data/options.json');
const rules = require('../data/validation.json');
const searchConfig = require('../data/search.json');
const appConfig = require('../data/app.json');
const { AppError } = require('../utils/errors');
const { logAction } = require('../utils/logs');
const { PROFILE_COLUMNS, toProfile, splitInterests } = require('../utils/profile');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const CITIES = new Set(options.cities);
const GENDERS = new Set(options.genders.map((g) => g.value));
const INTERESTS = new Set(options.interests.map((i) => i.value));
const SORTS = new Map(searchConfig.sorts.map((s) => [s.value, s]));

// Shown in the SQL panel: enough columns to compare with the screen.
const DISPLAY_COLUMNS = 'user_id, full_name, age, gender, location, interests';

// A query value as one string ("a,b" or ?x=a&x=b both work). Missing/empty -> ''.
function param(value) {
  if (Array.isArray(value)) return value.join(',');
  return typeof value === 'string' ? value.trim() : '';
}

// "a, b,,a" -> ['a','b']
function list(value) {
  return [...new Set(param(value).split(',').map((s) => s.trim()).filter(Boolean))];
}

function parseAgeBound(value) {
  const s = param(value);
  if (s === '') return null;
  const n = Number(s);
  if (!Number.isInteger(n) || n < rules.age.min || n > rules.age.max) throw new AppError(400, 'INVALID_AGE_RANGE');
  return n;
}

// Validates the query string and returns normalized filters, sort and page. Throws 400 on anything invalid.
function parseQuery(q) {
  const age_min = parseAgeBound(q.age_min);
  const age_max = parseAgeBound(q.age_max);
  if (age_min !== null && age_max !== null && age_min > age_max) throw new AppError(400, 'INVALID_AGE_RANGE');

  const gender = param(q.gender) || null;
  if (gender && !GENDERS.has(gender)) throw new AppError(400, 'INVALID_GENDER');

  const location = list(q.location);
  if (!location.every((c) => CITIES.has(c))) throw new AppError(400, 'INVALID_CITY');

  const interests = list(q.interests);
  if (!interests.every((i) => INTERESTS.has(i))) throw new AppError(400, 'INVALID_FILTER_INTERESTS');

  const sort = param(q.sort) || searchConfig.default_sort;
  if (!SORTS.has(sort)) throw new AppError(400, 'INVALID_SORT');

  const pageText = param(q.page) || '1';
  const page = Number(pageText);
  if (!/^\d+$/.test(pageText) || page < 1) throw new AppError(400, 'INVALID_PAGE');

  return { filters: { age_min, age_max, gender, location, interests }, sort, page };
}

// Builds the WHERE clause (with ? placeholders) and its parameters.
function buildWhere(filters, userId) {
  const where = ["account_type = 'user'", 'is_blocked = 0', 'user_id <> ?'];
  const params = [userId];

  if (filters.age_min !== null && filters.age_max !== null) {
    where.push('age BETWEEN ? AND ?');
    params.push(filters.age_min, filters.age_max);
  } else if (filters.age_min !== null) {
    where.push('age >= ?');
    params.push(filters.age_min);
  } else if (filters.age_max !== null) {
    where.push('age <= ?');
    params.push(filters.age_max);
  }
  if (filters.gender) {
    where.push('gender = ?');
    params.push(filters.gender);
  }
  if (filters.location.length) {
    where.push(`location IN (${filters.location.map(() => '?').join(', ')})`);
    params.push(...filters.location);
  }
  if (filters.interests.length) {
    // ANY of the selected interests. FIND_IN_SET matches whole items of the comma-separated column.
    where.push(`(${filters.interests.map(() => 'FIND_IN_SET(?, interests) > 0').join(' OR ')})`);
    params.push(...filters.interests);
  }
  return { whereSql: where.join('\n  AND '), params };
}

// GET /api/search?age_min=&age_max=&gender=&location=a,b&interests=a,b&sort=&page=
router.get('/', async (req, res) => {
  const { filters, sort, page } = parseQuery(req.query);
  const orderBy = SORTS.get(sort).order_by;
  const pageSize = searchConfig.page_size;
  const { whereSql, params } = buildWhere(filters, req.user.user_id);

  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM Users WHERE ${whereSql}`, params);
  const [rows] = await pool.query(
    `SELECT ${PROFILE_COLUMNS} FROM Users WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize]
  );

  const wanted = new Set(filters.interests);
  const results = rows.map((row) => ({
    ...toProfile(row),
    matched_interests: splitInterests(row.interests).filter((i) => wanted.has(i)),
  }));

  await logAction(req, req.user.user_id, 'search', { filters, sort, page, total });

  const body = {
    ok: true,
    filters,
    sort,
    page,
    page_size: pageSize,
    total,
    total_pages: Math.ceil(total / pageSize),
    results,
  };
  if (appConfig.show_sql) {
    // Display only: the same WHERE + ORDER BY with the values filled in (escaped), and no LIMIT.
    body.sql = mysql.format(
      `SELECT ${DISPLAY_COLUMNS}\nFROM Users\nWHERE ${whereSql}\nORDER BY ${orderBy};`,
      params
    );
  }
  res.json(body);
});

module.exports = router;
