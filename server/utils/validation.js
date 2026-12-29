// Field checks driven by data/validation.json. Each returns true when the value is valid.
const rules = require('../data/validation.json');
const options = require('../data/options.json');

const emailRe = new RegExp(rules.email.pattern);
const usernameRe = new RegExp(rules.username.pattern);

function isFilled(...values) {
  return values.every((v) => typeof v === 'string' && v.trim() !== '');
}

function isEmail(email) {
  return email.length <= rules.email.max_length && emailRe.test(email);
}

function isUsername(username) {
  return usernameRe.test(username);
}

function isFullName(name) {
  const len = name.trim().length;
  return len >= rules.full_name.min_length && len <= rules.full_name.max_length;
}

function isGender(gender) {
  return options.genders.some((g) => g.value === gender);
}

function isStrongPassword(password) {
  const r = rules.password;
  if (password.length < r.min_length || password.length > r.max_length) return false;
  if (r.require_letter && !/[A-Za-z֐-׿]/.test(password)) return false;
  if (r.require_digit && !/\d/.test(password)) return false;
  return true;
}

function isCity(city) {
  return options.cities.includes(city);
}

// Returns the age as an integer, or null if it is not a whole number in the allowed range.
function parseAge(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= rules.age.min && n <= rules.age.max ? n : null;
}

function isBio(bio) {
  return bio.length <= rules.bio.max_length;
}

// Returns a de-duplicated array of allowed interests, or null if invalid (wrong type, unknown value, count).
function parseInterests(value) {
  if (!Array.isArray(value) || !value.every((i) => typeof i === 'string')) return null;
  const list = [...new Set(value.map((i) => i.trim()))];
  const allowed = new Set(options.interests.map((i) => i.value));
  const r = rules.interests;
  if (list.length < r.min_count || list.length > r.max_count) return null;
  if (!list.every((i) => allowed.has(i))) return null;
  if (list.join(',').length > r.max_total_length) return null;
  return list;
}

module.exports = {
  isFilled,
  isEmail,
  isUsername,
  isFullName,
  isGender,
  isStrongPassword,
  isCity,
  parseAge,
  isBio,
  parseInterests,
};
