// Filters live in the URL query string, using the same names as GET /api/search.

export const EMPTY_FILTERS = { age_min: '', age_max: '', gender: '', location: [], interests: [] }

const splitList = (value) => (value ? value.split(',').map((s) => s.trim()).filter(Boolean) : [])

export function readFilters(params) {
  return {
    age_min: params.get('age_min') || '',
    age_max: params.get('age_max') || '',
    gender: params.get('gender') || '',
    location: splitList(params.get('location')),
    interests: splitList(params.get('interests')),
  }
}

// Builds the query object for setSearchParams (only non-empty values).
export function toQuery(filters, sort, page) {
  const q = {}
  if (filters.age_min !== '') q.age_min = String(filters.age_min)
  if (filters.age_max !== '') q.age_max = String(filters.age_max)
  if (filters.gender) q.gender = filters.gender
  if (filters.location.length) q.location = filters.location.join(',')
  if (filters.interests.length) q.interests = filters.interests.join(',')
  if (sort) q.sort = sort
  if (page && page > 1) q.page = String(page)
  return q
}

// Number of filter groups in use (for the mobile "סינון (N)" button).
export function countActive(f) {
  return [f.age_min !== '' || f.age_max !== '', !!f.gender, f.location.length > 0, f.interests.length > 0].filter(
    Boolean,
  ).length
}

// Same rule as the server: whole numbers in range, min <= max. Returns an error code or null.
export function checkAgeRange(f, meta) {
  const { min, max } = meta.validation.age
  const bad = (v) => v !== '' && (!Number.isInteger(Number(v)) || Number(v) < min || Number(v) > max)
  if (bad(f.age_min) || bad(f.age_max)) return 'INVALID_AGE_RANGE'
  if (f.age_min !== '' && f.age_max !== '' && Number(f.age_min) > Number(f.age_max)) return 'INVALID_AGE_RANGE'
  return null
}
