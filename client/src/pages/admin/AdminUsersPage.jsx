// Requirement 24 (all registered users, admins included, no paging) + 25 (block / unblock) + 26 (delete).
// Search and status filter live in the URL: /admin/users?q=noa&status=blocked
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { errorInfo, getOnce } from '../../api/client.js'
import Alert from '../../components/Alert.jsx'
import PageLoader from '../../components/PageLoader.jsx'
import ConfirmDialog from '../../components/admin/ConfirmDialog.jsx'
import SqlPanel from '../../components/search/SqlPanel.jsx'
import { USERS_TEXTS as T, fillText } from '../../config/admin.js'
import { useAuth } from '../../hooks/useAuth.js'
import { useMeta } from '../../hooks/useMeta.js'
import { formatDate, formatTime } from '../../utils/format.js'

const name = (u) => u.full_name || u.username

export default function AdminUsersPage() {
  const meta = useMeta()
  const { user: me } = useAuth()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const status = params.get('status') || ''
  const [search, setSearch] = useState(q)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [version, setVersion] = useState(0)
  // { type: 'block' | 'unblock' | 'delete', user }
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [dialogError, setDialogError] = useState(null)

  useEffect(() => {
    let alive = true
    getOnce('/admin/users', { params: { q: q || undefined, status: status || undefined }, version })
      .then(({ data }) => {
        if (!alive) return
        setData(data)
        setError(null)
      })
      .catch((err) => alive && setError(errorInfo(err).message))
    return () => {
      alive = false
    }
  }, [q, status, version])

  function setFilter(next) {
    const merged = { q, status, ...next }
    setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v)))
  }

  const open = (type, user) => {
    setNotice(null)
    setDialogError(null)
    setDialog({ type, user })
  }
  const closeDialog = useCallback(() => setDialog(null), [])

  async function confirm(typed) {
    const { type, user } = dialog
    setBusy(true)
    setDialogError(null)
    try {
      const { data } =
        type === 'delete'
          ? await api.delete(`/admin/users/${user.user_id}`, { data: { confirm_username: typed } })
          : await api.post(`/admin/users/${user.user_id}/${type}`)
      setNotice(data.message)
      setDialog(null)
      setVersion((v) => v + 1)
    } catch (err) {
      setDialogError(errorInfo(err).message)
    } finally {
      setBusy(false)
    }
  }

  const dialogProps = dialog && {
    block: {
      title: fillText(T.blockTitle, { name: name(dialog.user) }),
      body: fillText(T.blockBody, { name: name(dialog.user), username: dialog.user.username }),
      confirmLabel: T.blockConfirm,
      danger: true,
    },
    unblock: {
      title: fillText(T.unblockTitle, { name: name(dialog.user) }),
      body: fillText(T.unblockBody, { name: name(dialog.user), username: dialog.user.username }),
      confirmLabel: T.unblockConfirm,
    },
    delete: {
      title: fillText(T.deleteTitle, { name: name(dialog.user) }),
      body: T.deleteBody,
      confirmLabel: T.deleteConfirm,
      danger: true,
      typeToConfirm: dialog.user.username,
    },
  }[dialog.type]

  const filters = meta?.admin.user_filters || []
  const typeLabel = (v) => meta?.options.account_types.find((a) => a.value === v)?.label || v

  return (
    <div className="admin-page">
      <div className="admin-title-row">
        <h2>{T.title}</h2>
      </div>

      <form
        className="card admin-card filter-row"
        onSubmit={(e) => {
          e.preventDefault()
          setFilter({ q: search.trim() })
        }}
        noValidate
      >
        <label className="field field-wide">
          <span>{T.search}</span>
          <input
            type="search"
            value={search}
            maxLength={meta?.admin.search_max_length}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="field">
          <span>{T.status}</span>
          <select value={status || meta?.admin.default_user_filter || ''} onChange={(e) => setFilter({ status: e.target.value })}>
            {filters.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </form>

      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>
      {!data && !error && <PageLoader />}

      {data && (
        <>
          <p className="count-line" data-count={data.shown} data-total={data.total}>
            {fillText(T.shown, { shown: data.shown, total: data.total })}
          </p>
          <div className="table-wrap">
            <table className="admin-table users-table">
              <thead>
                <tr>
                  {T.columns.map((c) => (
                    <th key={c} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => {
                  const isAdmin = u.account_type === 'admin'
                  return (
                    <tr key={u.user_id} data-user-id={u.user_id}>
                      <td>{u.user_id}</td>
                      <td className="nowrap">
                        {u.online && <span className="online-dot" title={T.online} aria-label={T.online} />}
                        {u.full_name || T.never}
                      </td>
                      <td className="ltr">
                        {u.username}
                        <div className="cell-sub">{u.email}</div>
                      </td>
                      <td>{[u.gender, u.age, u.location].filter(Boolean).join(' · ') || T.never}</td>
                      <td>{isAdmin ? <span className="pill pill-admin">{typeLabel(u.account_type)}</span> : typeLabel(u.account_type)}</td>
                      <td>
                        <div className="pill-stack">
                          {u.is_blocked ? (
                            <span className="pill pill-blocked">{T.blocked}</span>
                          ) : (
                            <span className="pill pill-ok">{T.active}</span>
                          )}
                          {u.email_verified ? (
                            <span className="pill pill-ok">{T.verified}</span>
                          ) : (
                            <span className="pill">{T.notVerified}</span>
                          )}
                        </div>
                      </td>
                      <td className="nowrap">{formatDate(u.created_at)}</td>
                      <td className="nowrap">
                        {u.last_login ? (
                          <>
                            {formatDate(u.last_login)}
                            <div className="cell-sub">{formatTime(u.last_login)}</div>
                          </>
                        ) : (
                          T.never
                        )}
                      </td>
                      <td>
                        {!isAdmin && u.user_id !== me.user_id && (
                          <div className="row-actions">
                            {u.is_blocked ? (
                              <button type="button" className="btn btn-small btn-outline" onClick={() => open('unblock', u)}>
                                {T.unblock}
                              </button>
                            ) : (
                              <button type="button" className="btn btn-small btn-outline btn-danger" onClick={() => open('block', u)}>
                                {T.block}
                              </button>
                            )}
                            <button type="button" className="btn btn-small btn-danger" onClick={() => open('delete', u)}>
                              {T.delete}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {data.sql && <SqlPanel sql={data.sql} total={data.shown} note={T.sqlNote} />}
        </>
      )}

      {dialog && (
        <ConfirmDialog
          key={`${dialog.type}-${dialog.user.user_id}`}
          {...dialogProps}
          busy={busy}
          error={dialogError}
          onConfirm={confirm}
          onCancel={closeDialog}
        />
      )}
    </div>
  )
}
