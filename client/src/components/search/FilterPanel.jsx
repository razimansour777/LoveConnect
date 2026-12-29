// Draft filters; nothing is searched until "חיפוש" is pressed.
// The parent remounts this component (key) when the applied filters in the URL change.
import { useState } from 'react'
import { errorText } from '../../hooks/useMeta.js'
import { checkAgeRange, EMPTY_FILTERS } from '../../utils/searchParams.js'
import Alert from '../Alert.jsx'
import { FIELD_LABELS as F, fill } from '../../config/common.js'
import { FILTER_TEXTS as T } from '../../config/search.js'

const CITIES_SHOWN = 8

export default function FilterPanel({ meta, initial, onApply, onReset }) {
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState(null)
  const cities = meta.options.cities
  const hiddenSelected = draft.location.some((c) => cities.indexOf(c) >= CITIES_SHOWN)
  const [allCities, setAllCities] = useState(hiddenSelected)
  const { min, max } = meta.validation.age

  const set = (name) => (e) => setDraft((d) => ({ ...d, [name]: e.target.value }))
  const toggle = (name, value) =>
    setDraft((d) => ({
      ...d,
      [name]: d[name].includes(value) ? d[name].filter((v) => v !== value) : [...d[name], value],
    }))

  function onSubmit(e) {
    e.preventDefault()
    const code = checkAgeRange(draft, meta)
    if (code) return setError(errorText(meta, code))
    setError(null)
    onApply(draft)
  }

  function reset() {
    setDraft(EMPTY_FILTERS)
    setError(null)
    onReset()
  }

  const visibleCities = allCities ? cities : cities.slice(0, CITIES_SHOWN)

  return (
    <form className="filter-form" onSubmit={onSubmit} noValidate>
      <Alert>{error}</Alert>

      <fieldset className="filter-group">
        <legend>{F.age}</legend>
        <div className="age-range">
          <label className="field">
            <span>{T.ageFrom}</span>
            <input type="number" inputMode="numeric" min={min} max={max} placeholder={String(min)}
              value={draft.age_min} onChange={set('age_min')} />
          </label>
          <label className="field">
            <span>{T.ageTo}</span>
            <input type="number" inputMode="numeric" min={min} max={max} placeholder={String(max)}
              value={draft.age_max} onChange={set('age_max')} />
          </label>
        </div>
      </fieldset>

      <fieldset className="filter-group">
        <legend>{F.gender}</legend>
        <div className="radio-row">
          {[{ value: '', label: T.allGenders }, ...meta.options.genders].map((g) => (
            <label key={g.value || 'all'} className={draft.gender === g.value ? 'radio-pill on' : 'radio-pill'}>
              <input type="radio" name="gender" value={g.value} checked={draft.gender === g.value}
                onChange={set('gender')} />
              {g.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="filter-group">
        <legend>
          {F.city} {draft.location.length > 0 && <span className="counter-inline">({draft.location.length})</span>}
        </legend>
        <div className="chips">
          {visibleCities.map((c) => (
            <button key={c} type="button" className={draft.location.includes(c) ? 'chip chip-on' : 'chip'}
              aria-pressed={draft.location.includes(c)} onClick={() => toggle('location', c)}>
              {c}
            </button>
          ))}
        </div>
        {cities.length > CITIES_SHOWN && (
          <button type="button" className="link-button small" onClick={() => setAllCities((v) => !v)}>
            {allCities ? T.showLess : fill(T.showMore, { n: cities.length - CITIES_SHOWN })}
          </button>
        )}
      </fieldset>

      <fieldset className="filter-group">
        <legend>
          {F.interests}{' '}
          {draft.interests.length > 0 && <span className="counter-inline">({draft.interests.length})</span>}
        </legend>
        <div className="chips">
          {meta.options.interests.map((i) => (
            <button key={i.value} type="button"
              className={draft.interests.includes(i.value) ? 'chip chip-on' : 'chip'}
              aria-pressed={draft.interests.includes(i.value)} onClick={() => toggle('interests', i.value)}>
              {i.label}
            </button>
          ))}
        </div>
        <p className="hint">
          {T.interestsHintBefore} <strong>{T.interestsHintStrong}</strong> {T.interestsHintAfter}
        </p>
      </fieldset>

      <div className="filter-buttons">
        <button type="submit" className="btn">{T.submit}</button>
        <button type="button" className="btn btn-outline" onClick={reset}>{T.reset}</button>
      </div>
    </form>
  )
}
