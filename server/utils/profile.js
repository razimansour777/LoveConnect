// Which Users columns leave the server, and in what shape.
const rules = require('../data/validation.json');

// The logged-in user's own view (includes email; is_blocked is loaded for requireAuth but stripped by toSelf).
const SELF_COLUMNS =
  'user_id, email, username, full_name, age, gender, location, bio, interests, profile_image_url, account_type, is_blocked, created_at, last_login';

// What other users may see. Never: email, password_hash, is_blocked, account_type, last_login, created_at.
const PROFILE_COLUMNS = 'user_id, username, full_name, age, gender, location, bio, interests, profile_image_url';
const PROFILE_FIELDS = PROFILE_COLUMNS.split(', ');

// PROFILE_COLUMNS with a table alias, for JOINs: profileColumns('u') -> 'u.user_id, u.username, ...'
const profileColumns = (alias) => PROFILE_FIELDS.map((c) => `${alias}.${c}`).join(', ');

// "a,b,c" (DB) -> ['a','b','c'] (API)
function splitInterests(value) {
  return value ? value.split(',').filter(Boolean) : [];
}

function isProfileComplete(row) {
  return rules.profile_complete.required.every((field) => {
    const v = row[field];
    return v !== null && v !== undefined && String(v).trim() !== '';
  });
}

// Own view: everything in SELF_COLUMNS except is_blocked, plus the computed profile_complete flag.
function toSelf(row) {
  const { password_hash, is_blocked, ...user } = row;
  return { ...user, interests: splitInterests(row.interests), profile_complete: isProfileComplete(row) };
}

// Public view: only PROFILE_FIELDS, whatever the row contains.
function toProfile(row) {
  const profile = {};
  for (const field of PROFILE_FIELDS) profile[field] = row[field] ?? null;
  profile.interests = splitInterests(row.interests);
  return profile;
}

module.exports = {
  SELF_COLUMNS,
  PROFILE_COLUMNS,
  profileColumns,
  toSelf,
  toProfile,
  isProfileComplete,
  splitInterests,
};
