// Client-side checks mirror the server (same rules from /api/meta, same order).
// Each returns an error code or null. The server validates again on every request.

const blank = (v) => !v || !String(v).trim()

function isStrongPassword(pw, rule) {
  if (pw.length < rule.min_length || pw.length > rule.max_length) return false
  if (rule.require_letter && !/[A-Za-z֐-׿]/.test(pw)) return false
  if (rule.require_digit && !/\d/.test(pw)) return false
  return true
}

export function isEmail(email, meta) {
  const r = meta.validation.email
  return email.length <= r.max_length && new RegExp(r.pattern).test(email)
}

export function checkLogin(f, meta) {
  if (blank(f.email) || blank(f.password)) return 'MISSING_FIELDS'
  if (!isEmail(f.email.trim().toLowerCase(), meta)) return 'INVALID_EMAIL'
  return null
}

export function checkRegister(f, meta) {
  const v = meta.validation
  if ([f.full_name, f.username, f.email, f.gender, f.password, f.confirm_password].some(blank)) {
    return 'MISSING_FIELDS'
  }
  if (!isEmail(f.email.trim().toLowerCase(), meta)) return 'INVALID_EMAIL'
  const nameLen = f.full_name.trim().length
  if (nameLen < v.full_name.min_length || nameLen > v.full_name.max_length) return 'INVALID_FULL_NAME'
  if (!new RegExp(v.username.pattern).test(f.username.trim())) return 'INVALID_USERNAME'
  if (!meta.options.genders.some((g) => g.value === f.gender)) return 'INVALID_GENDER'
  if (!isStrongPassword(f.password, v.password)) return 'WEAK_PASSWORD'
  if (f.password !== f.confirm_password) return 'PASSWORDS_MISMATCH'
  if (!f.terms) return 'TERMS_NOT_ACCEPTED'
  return null
}

// Same order as PUT /api/profile/me on the server.
export function checkProfile(f, meta) {
  const v = meta.validation
  if ([f.full_name, f.gender, f.location].some(blank) || blank(f.age)) return 'MISSING_FIELDS'
  const nameLen = f.full_name.trim().length
  if (nameLen < v.full_name.min_length || nameLen > v.full_name.max_length) return 'INVALID_FULL_NAME'
  const age = Number(f.age)
  if (!Number.isInteger(age) || age < v.age.min || age > v.age.max) return 'INVALID_AGE'
  if (!meta.options.genders.some((g) => g.value === f.gender)) return 'INVALID_GENDER'
  if (!meta.options.cities.includes(f.location)) return 'INVALID_CITY'
  if (f.bio.trim().length > v.bio.max_length) return 'BIO_TOO_LONG'
  if (f.interests.length < v.interests.min_count || f.interests.length > v.interests.max_count) {
    return 'INVALID_INTERESTS'
  }
  return null
}

// Checks a chosen image file before upload. Returns an error code or null.
export function checkImageFile(file, meta) {
  const rule = meta.validation.image
  const name = file.name.toLowerCase()
  if (file.type === 'image/heic' || file.type === 'image/heif' || /\.(heic|heif)$/.test(name)) {
    return 'HEIC_NOT_SUPPORTED'
  }
  if (!rule.accept.split(',').includes(file.type)) return 'INVALID_IMAGE_TYPE'
  if (file.size > rule.max_mb * 1024 * 1024) return 'IMAGE_TOO_LARGE'
  return null
}

// How many of the profile_complete fields are filled: { done, total }.
export function profileProgress(user, meta) {
  const required = meta.validation.profile_complete.required
  const done = required.filter((field) => {
    const value = user[field]
    return Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined && String(value).trim() !== ''
  }).length
  return { done, total: required.length }
}

export function checkNewPassword(f, meta) {
  if (blank(f.password) || blank(f.confirm_password)) return 'MISSING_FIELDS'
  if (!isStrongPassword(f.password, meta.validation.password)) return 'WEAK_PASSWORD'
  if (f.password !== f.confirm_password) return 'PASSWORDS_MISMATCH'
  return null
}
