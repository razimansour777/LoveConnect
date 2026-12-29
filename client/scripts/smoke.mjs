// Real page-load smoke test with the installed Chrome (playwright-core, no browser download).
//
//   npm run smoke                                   -> http://localhost:5174 (test pair: Vite 5174 -> API 5055)
//   BASE_URL=http://localhost:5173 npm run smoke    -> the normal dev server
//   BROWSER_CHANNEL=msedge npm run smoke            -> use Edge instead of Chrome
//
// Fails (exit 1) on any console error, uncaught page error, HTTP 5xx, or missing expected text.
// The likes and chat flows need the clean seed pair maya/eitan, so run it right after `npm run db:reset`.
// It writes to the database (logins, logs, one like each way, a match, chat messages, one chat image
// and one report by maya on eitan). The admin section then blocks and unblocks maya, resolves maya's
// report (blocking eitan, then unblocking him), dismisses yossi's seed report, and registers, verifies
// and deletes one temporary user. It reads the DB directly (server/.env) for the COUNT(*) checks.
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

// The admin checks compare the screen with real COUNT(*) queries, using the server's own mysql2,
// .env (DB settings, JWT_SECRET) and token helper. Nothing extra is installed.
const serverRequire = createRequire(new URL('../../server/package.json', import.meta.url))
const mysql = serverRequire('mysql2/promise')
const serverConfig = serverRequire('./config.js')
const { signVerifyToken } = serverRequire('./utils/tokens.js')
const SERVER_DIR = fileURLToPath(new URL('../../server/', import.meta.url))
let db = null

const BASE = (process.env.BASE_URL || 'http://localhost:5174').replace(/\/$/, '')
const CHANNEL = process.env.BROWSER_CHANNEL || 'chrome'
const PASSWORD = 'Test123!'
const TIMEOUT = 8000

const USERS = {
  noa: { email: 'noa@loveconnect.local', name: 'נועה לוי' },
  maya: { email: 'maya@loveconnect.local', name: 'מאיה מזרחי', id: 4 },
  eitan: { email: 'eitan@loveconnect.local', name: 'איתן גולן', id: 11 },
}

let failures = 0
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
  if (!ok) failures++
}

// Pages whose console errors are expected for a moment (the simulated network error).
const muted = new Set()

// Collects console errors, page errors and 5xx responses for one page.
function watch(page, label) {
  const problems = []
  page.on('console', (m) => m.type() === 'error' && !muted.has(page) && problems.push(`[${label}] console: ${m.text()}`))
  page.on('pageerror', (e) => problems.push(`[${label}] pageerror: ${e.message}`))
  page.on('response', (r) => r.status() >= 500 && problems.push(`[${label}] HTTP ${r.status()} ${r.url()}`))
  return problems
}

async function hasText(page, text, timeout = TIMEOUT) {
  try {
    await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout })
    return true
  } catch {
    return false
  }
}

async function visit(page, path, expected) {
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded' })
  const ok = await hasText(page, expected)
  check(`page ${path} shows "${expected}"`, ok)
}

async function login(page, user) {
  await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' })
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'התחברות' }) })
  await card.getByLabel('דוא"ל').fill(user.email)
  await card.getByLabel('סיסמה').fill(PASSWORD)
  await card.getByRole('button', { name: 'התחברות' }).click()
  const ok = await page
    .locator('.navbar')
    .waitFor({ state: 'visible', timeout: TIMEOUT })
    .then(() => true)
    .catch(() => false)
  check(`login as ${user.email}`, ok)
}

async function navBadge(page, name) {
  const badge = page.locator(`.navbar-links [data-badge="${name}"]`).first()
  return (await badge.textContent({ timeout: 1000 }).catch(() => '')) || ''
}

// Calls the API from inside the page, with that page's own login token.
function apiFrom(page, path) {
  return page.evaluate(async (p) => {
    const token = localStorage.getItem('lc_token') || sessionStorage.getItem('lc_token')
    const res = await fetch(`/api${p}`, { headers: { Authorization: `Bearer ${token}` } })
    return res.json()
  }, path)
}

// Send JSON to the API from inside the page (with its login token, if any) -> { status, body }.
function apiCall(page, method, path, body) {
  return page.evaluate(
    async ([m, p, b]) => {
      const token = localStorage.getItem('lc_token') || sessionStorage.getItem('lc_token')
      const res = await fetch(`/api${p}`, {
        method: m,
        headers: { ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json' },
        body: b === undefined ? undefined : JSON.stringify(b),
      })
      return { status: res.status, body: await res.json() }
    },
    [method, path, body],
  )
}

const apiPost = (page, path, body) => apiCall(page, 'POST', path, body)

async function waitFor(fn, timeout = TIMEOUT) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return true
    await new Promise((r) => setTimeout(r, 200))
  }
  return false
}

const imageLoaded = (locator) => waitFor(() => locator.evaluate((img) => img.complete && img.naturalWidth > 0))

// A 1x1 PNG, made in memory (no file in the repo).
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

// First column of the first row of a query, as a number (COUNT(*) etc).
async function count(sql, params = []) {
  const [rows] = await db.query(sql, params)
  return Number(Object.values(rows[0])[0])
}

async function one(sql, params = []) {
  const [rows] = await db.query(sql, params)
  return rows[0]
}

// Fills the user login form without asserting success (for the blocked-user checks).
async function tryLogin(page, email) {
  await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' })
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'התחברות' }) })
  await card.getByLabel('דוא"ל').fill(email)
  await card.getByLabel('סיסמה').fill(PASSWORD)
  await card.getByRole('button', { name: 'התחברות' }).click()
}

const BLOCKED_TEXT = 'החשבון שלך חסום'
const isBlocked = async (id) => (await count('SELECT is_blocked FROM Users WHERE user_id = ?', [id])) === 1

async function adminSection(browser, problems, { maya, eitan }) {
  const ctx = await browser.newContext()
  const admin = await ctx.newPage()
  const pAdmin = watch(admin, 'admin')

  await admin.goto(`${BASE}/admin/login`, { waitUntil: 'domcontentloaded' })
  await admin.getByLabel('שם משתמש').fill('admin')
  await admin.getByLabel('סיסמה').fill('Admin123!')
  await admin.getByRole('button', { name: 'כניסה' }).click()
  check('admin logs in at /admin/login', await hasText(admin, 'לוח בקרה') && (await waitFor(async () => new URL(admin.url()).pathname === '/admin')))

  // T23: every tile equals its COUNT(*) query
  const tile = async (key) => Number(await admin.locator(`[data-stat="${key}"] strong`).textContent({ timeout: TIMEOUT }))
  const T23 = {
    total_users: 'SELECT COUNT(*) FROM Users',
    messages_today: 'SELECT COUNT(*) FROM Messages WHERE created_at >= CURDATE() AND created_at < CURDATE() + INTERVAL 1 DAY',
    matches: 'SELECT COUNT(*) FROM Matches',
    blocked_users: 'SELECT COUNT(*) FROM Users WHERE is_blocked = 1',
  }
  for (const [key, sql] of Object.entries(T23)) {
    const [ui, real] = [await tile(key), await count(sql)]
    check(`T23 dashboard ${key} = COUNT(*)`, ui === real, `${ui} vs ${real}`)
  }
  const online = await tile('online_users')
  check('T23 online users counts maya and eitan (live sockets)', online >= 2, `${online}`)
  await admin.locator('[data-stat="total_users"] .tile-sql summary').click()
  check('T23 the tile shows its SQL', await hasText(admin, 'SELECT COUNT(*) AS value FROM Users;'))

  const today = (await one("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS d")).d
  await admin.goto(`${BASE}/admin?from=${today}&to=${today}`, { waitUntil: 'domcontentloaded' })
  const rangeTile = async (key) => Number(await admin.locator(`[data-range-stat="${key}"] strong`).textContent({ timeout: TIMEOUT }))
  const todayMessages = await count('SELECT COUNT(*) FROM Messages WHERE created_at >= ? AND created_at < ? + INTERVAL 1 DAY', [today, today])
  check('T23 date filter: messages today = COUNT(*) in range', (await rangeTile('messages')) === todayMessages, `${todayMessages}`)
  await admin.goto(`${BASE}/admin?from=2020-01-01&to=2020-01-02`, { waitUntil: 'domcontentloaded' })
  check('T23 empty range shows "אין נתונים להצגה"', await hasText(admin, 'אין נתונים להצגה'))

  // T24: the list has exactly COUNT(*) rows of Users
  await admin.goto(`${BASE}/admin/users`, { waitUntil: 'domcontentloaded' })
  await admin.locator('.users-table tbody tr').first().waitFor({ timeout: TIMEOUT })
  const rows = await admin.locator('.users-table tbody tr').count()
  const users = await count('SELECT COUNT(*) FROM Users')
  check('T24 users list rows = COUNT(*) FROM Users', rows === users, `${rows} vs ${users}`)
  check(`T24 "מוצגים ${users} מתוך ${users}"`, await hasText(admin, `מוצגים ${users} מתוך ${users} משתמשים`))
  const mayaRow = admin.locator(`tr[data-user-id="${USERS.maya.id}"]`)
  check('T24 maya is shown online', (await mayaRow.locator('.online-dot').count()) === 1)

  // T25 (UC-007): cancel returns to the list, then block -> is_blocked = 1, maya dropped live, login refused
  const dialog = admin.getByRole('dialog')
  await mayaRow.getByRole('button', { name: 'חסום משתמש' }).click()
  await dialog.getByRole('button', { name: 'ביטול' }).click()
  check('T25 cancel closes the dialog, nothing changes', (await dialog.count()) === 0 && !(await isBlocked(USERS.maya.id)))

  muted.add(maya)
  await mayaRow.getByRole('button', { name: 'חסום משתמש' }).click()
  await dialog.getByRole('button', { name: 'חסום משתמש' }).click()
  check('T25 "משתמש נחסם בהצלחה"', await hasText(admin, 'משתמש נחסם בהצלחה'))
  check('T25 Users.is_blocked = 1', await isBlocked(USERS.maya.id))
  check('T25 maya is dropped live to /auth with the BLOCKED notice', (await waitFor(async () => new URL(maya.url()).pathname === '/auth')) && (await hasText(maya, BLOCKED_TEXT)))
  await tryLogin(maya, USERS.maya.email)
  check('T25 blocked maya cannot log in', (await hasText(maya, BLOCKED_TEXT)) && (await maya.locator('.navbar').count()) === 0)

  await mayaRow.getByRole('button', { name: 'בטל חסימה' }).click()
  await dialog.getByRole('button', { name: 'בטל חסימה' }).click()
  check('T25 "החסימה בוטלה בהצלחה", is_blocked = 0', (await hasText(admin, 'החסימה בוטלה בהצלחה')) && !(await isBlocked(USERS.maya.id)))
  await login(maya, USERS.maya)
  muted.delete(maya)

  muted.add(admin)
  const self = await apiPost(admin, '/admin/users/1/block')
  check('T25 the admin cannot block himself', self.status === 400 && self.body.code === 'CANNOT_MODIFY_SELF')
  const selfDelete = await apiCall(admin, 'DELETE', '/admin/users/1', { confirm_username: 'admin' })
  check('T26 the admin cannot delete himself', selfDelete.status === 400 && selfDelete.body.code === 'CANNOT_MODIFY_SELF')
  await admin.waitForTimeout(300)
  muted.delete(admin)

  // T27 (UC-008): maya's report on eitan -> notes required -> approve + block eitan in the same step
  await admin.goto(`${BASE}/admin/reports`, { waitUntil: 'domcontentloaded' })
  const mayaReport = admin.locator('.reports-table tbody tr', { hasText: USERS.maya.name })
  await mayaReport.getByRole('link', { name: 'פרטים' }).click()
  check('T27 the report details open', await hasText(admin, 'טיפול בדיווח'))
  check('T27 reason value is shown', await hasText(admin, 'הטרדה'))
  await admin.getByRole('button', { name: 'אישור הדיווח (טופל)' }).click()
  check('T27 closing without notes -> "נא למלא הערת מנהל"', await hasText(admin, 'נא למלא הערת מנהל'))
  muted.add(eitan)
  await admin.getByLabel(/הערת מנהל/).fill('נבדק: הטרדה בצ\'אט, המשתמש נחסם')
  await admin.getByLabel(/לחסום גם את/).check()
  await admin.getByRole('button', { name: 'אישור הדיווח (טופל)' }).click()
  check('T27 "דיווח טופל בהצלחה"', await hasText(admin, 'דיווח טופל בהצלחה'))
  const r27 = await one('SELECT report_id, status, admin_notes, resolved_at FROM Reports WHERE reporter_id = ? AND reported_id = ?', [USERS.maya.id, USERS.eitan.id])
  check('T27 Reports: status resolved, admin_notes, resolved_at', r27?.status === 'resolved' && r27.admin_notes?.startsWith('נבדק') && !!r27.resolved_at, JSON.stringify(r27))
  check('T27 the reported user is blocked in the same step', await isBlocked(USERS.eitan.id))
  check('T27 eitan is dropped live to /auth', (await waitFor(async () => new URL(eitan.url()).pathname === '/auth')) && (await hasText(eitan, BLOCKED_TEXT)))
  check('T27 the handled report is read-only', await hasText(admin, 'הדיווח טופל ולא ניתן לשנות אותו'))
  muted.add(admin)
  const again = await apiCall(admin, 'PATCH', `/admin/reports/${r27?.report_id}`, { status: 'dismissed', admin_notes: 'x' })
  check('T27 a handled report cannot change (409)', again.status === 409 && again.body.code === 'REPORT_ALREADY_HANDLED')
  await admin.waitForTimeout(300)
  muted.delete(admin)
  const unblock = await apiPost(admin, `/admin/users/${USERS.eitan.id}/unblock`)
  check('T25 unblock eitan -> he can log in again', unblock.status === 200)
  await login(eitan, USERS.eitan)
  muted.delete(eitan)

  // T27 reject: yossi's seed report on shira -> dismissed with notes
  await admin.goto(`${BASE}/admin/reports`, { waitUntil: 'domcontentloaded' })
  await admin.locator('.reports-table tbody tr', { hasText: 'יוסי כהן' }).getByRole('link', { name: 'פרטים' }).click()
  await admin.getByLabel(/הערת מנהל/).fill('לא נמצאה הפרה')
  await admin.getByRole('button', { name: 'דחיית הדיווח' }).click()
  check('T27 reject -> "דיווח טופל בהצלחה"', await hasText(admin, 'דיווח טופל בהצלחה'))
  // shira has only this seed report, so the count on the page must update to 0 open without a reload
  check('T27 the reported user\'s open count updates after closing', await hasText(admin, 'דיווחים על משתמש זה: 1 (מתוכם 0 פתוחים)'))
  const r27b = await one(
    "SELECT r.status, r.admin_notes, r.resolved_at FROM Reports r JOIN Users u ON u.user_id = r.reporter_id WHERE u.username = 'yossi_cohen'",
  )
  check('T27 Reports: status dismissed, admin_notes', r27b?.status === 'dismissed' && r27b.admin_notes === 'לא נמצאה הפרה' && !!r27b.resolved_at)

  // Email verification (UC-001): a new user, the link from the welcome email, used twice
  const tmpName = `smoke_${Date.now() % 1000000}`
  const tmp = { email: `${tmpName}@loveconnect.local`, name: 'משתמש בדיקה' }
  const reg = await apiPost(admin, '/auth/register', {
    full_name: tmp.name,
    username: tmpName,
    email: tmp.email,
    gender: 'זכר',
    password: PASSWORD,
    confirm_password: PASSWORD,
    terms: true,
  })
  tmp.id = reg.body.user?.user_id
  check('register a temporary user', reg.status === 201 && !!tmp.id)
  const tmpCtx = await browser.newContext()
  const tmpPage = await tmpCtx.newPage()
  const pTmp = watch(tmpPage, 'tmp')
  const link = `/verify-email?token=${encodeURIComponent(signVerifyToken(tmp.id, tmp.email))}`
  await tmpPage.goto(BASE + link, { waitUntil: 'domcontentloaded' })
  check('verify: "כתובת הדוא"ל אומתה בהצלחה!"', await hasText(tmpPage, 'כתובת הדוא"ל אומתה בהצלחה!'))
  const verifySql = "SELECT COUNT(*) FROM Activity_Logs WHERE user_id = ? AND action_type = 'verify_email'"
  check('verify: one verify_email row in Activity_Logs', (await count(verifySql, [tmp.id])) === 1)
  await tmpPage.goto(BASE + link, { waitUntil: 'domcontentloaded' })
  check('verify: second open says already verified, no new row', (await hasText(tmpPage, 'כבר אומתה')) && (await count(verifySql, [tmp.id])) === 1)
  muted.add(tmpPage)
  await tmpPage.goto(`${BASE}/verify-email?token=broken`, { waitUntil: 'domcontentloaded' })
  check('verify: a broken link is refused', await hasText(tmpPage, 'אינו תקף או שפג תוקפו'))
  muted.delete(tmpPage)

  // T26: the temp user logs in and uploads a profile image, the admin deletes them (username typed)
  await login(tmpPage, tmp)
  const upload = await tmpPage.request.post(`${BASE}/api/profile/me/image`, {
    headers: { Authorization: `Bearer ${await tmpPage.evaluate(() => localStorage.getItem('lc_token') || sessionStorage.getItem('lc_token'))}` },
    multipart: { image: { name: 'pixel.png', mimeType: 'image/png', buffer: PNG } },
  })
  const imageUrl = (await upload.json().catch(() => ({}))).user?.profile_image_url || ''
  const imageFile = imageUrl ? SERVER_DIR + imageUrl.replace(/^\//, '') : ''
  check('T26 the temp user has a profile image file', upload.status() === 200 && !!imageFile && existsSync(imageFile), imageUrl)
  await tmpPage.goto(`${BASE}/search`, { waitUntil: 'domcontentloaded' })
  await tmpPage.waitForTimeout(1000) // socket connected

  await admin.goto(`${BASE}/admin/users?q=${tmpName}`, { waitUntil: 'domcontentloaded' })
  const tmpRow = admin.locator(`tr[data-user-id="${tmp.id}"]`)
  check('the users list shows "אומת" for the verified user', (await tmpRow.locator('.pill', { hasText: 'אומת' }).first().textContent({ timeout: TIMEOUT }).catch(() => '')) === 'אומת')
  muted.add(tmpPage)
  await tmpRow.getByRole('button', { name: 'מחק' }).click()
  const confirmDelete = dialog.getByRole('button', { name: 'מחק לצמיתות' })
  check('T26 delete stays disabled until the username is typed', await confirmDelete.isDisabled())
  await dialog.getByRole('textbox').fill(tmpName)
  await confirmDelete.click()
  check('T26 "המשתמש נמחק לצמיתות"', await hasText(admin, 'המשתמש נמחק לצמיתות'))
  check('T26 the row no longer exists in Users', (await count('SELECT COUNT(*) FROM Users WHERE user_id = ?', [tmp.id])) === 0)
  check('T26 the profile image file is removed', !existsSync(imageFile))
  check(
    'T26 the deleted user\'s log rows stay (user_id NULL)',
    (await count("SELECT COUNT(*) FROM Activity_Logs WHERE user_id IS NULL AND action_type IN ('register', 'verify_email') AND action_details LIKE ?", [`%${tmpName}%`])) === 2,
  )
  check('T26 the deleted user is dropped live to /auth', await waitFor(async () => new URL(tmpPage.url()).pathname === '/auth'))
  await tmpCtx.close()

  // T29: login, like, message, report and every admin action have a row with user_id, action type and time
  const T29 = [
    ['login', USERS.maya.id],
    ['like', USERS.maya.id],
    ['message', USERS.maya.id],
    ['report_user', USERS.maya.id],
    ['admin_login', 1],
    ['admin_view_dashboard', 1],
    ['admin_view_users', 1],
    ['admin_view_reports', 1],
    ['admin_block_user', 1],
    ['admin_unblock_user', 1],
    ['admin_update_report', 1],
    ['admin_delete_user', 1],
    ['admin_action_failed', 1],
  ]
  for (const [action, userId] of T29) {
    const n = await count('SELECT COUNT(*) FROM Activity_Logs WHERE action_type = ? AND user_id = ? AND created_at IS NOT NULL', [action, userId])
    check(`T29 Activity_Logs has ${action} by user ${userId}`, n > 0, `${n}`)
  }

  // T29 view: filtered by action type, and the deleted user's rows
  await admin.goto(`${BASE}/admin/logs?action_type=admin_block_user`, { waitUntil: 'domcontentloaded' })
  await admin.locator('.logs-table tbody tr').first().waitFor({ timeout: TIMEOUT }).catch(() => {})
  const blockRows = await admin.locator('.logs-table tbody tr').count()
  const blockCount = await count("SELECT COUNT(*) FROM Activity_Logs WHERE action_type = 'admin_block_user'")
  check('T29 logs page filter by action = COUNT(*)', blockRows === blockCount && blockCount >= 2, `${blockRows} vs ${blockCount}`)
  await admin.goto(`${BASE}/admin/logs?user_id=none&action_type=register`, { waitUntil: 'domcontentloaded' })
  check('T29 a deleted user\'s row shows "משתמש נמחק / לא מזוהה"', await hasText(admin.locator('.logs-table'), 'משתמש נמחק / לא מזוהה'))
  check('T29 viewing the log is logged (admin_view_logs)', (await count("SELECT COUNT(*) FROM Activity_Logs WHERE action_type = 'admin_view_logs' AND user_id = 1")) >= 2)

  problems.push(...pAdmin, ...pTmp)
  await ctx.close()
}

async function main() {
  console.log(`Smoke test on ${BASE} with ${CHANNEL}\n`)
  const browser = await chromium.launch({ channel: CHANNEL, headless: true })
  const problems = []

  try {
    // ---- 1. public pages + one user through every page ----
    const ctx = await browser.newContext()
    const page = await ctx.newPage()
    const p1 = watch(page, 'noa')

    await visit(page, '/status', 'מצב המערכת')
    check('status card says the DB is connected', await hasText(page, 'מחובר'))
    await visit(page, '/auth', 'הרשמה')

    await login(page, USERS.noa)
    await visit(page, '/', 'שלום')
    await visit(page, '/search', 'נמצאו')
    check('search cards show like states', await hasText(page, 'שלח לייק'))
    await visit(page, '/profile', 'הפרטים שלי')
    await visit(page, '/profile/preview', 'כך משתמשים אחרים רואים')
    await visit(page, '/users/3', 'יוסי כהן')
    await visit(page, '/matches', 'ההתאמות שלי')
    await page.locator('.match-card').first().waitFor({ timeout: TIMEOUT }).catch(() => {})
    const matchCards = await page.locator('.match-card').count()
    check('noa sees her 2 seed matches', matchCards === 2, `${matchCards} cards`)
    await visit(page, '/matches?tab=received', 'דניאל פרץ')
    check('nav badge shows 1 received like', (await page.locator('.navbar-links [data-badge="likes"]').first().textContent().catch(() => '')) === '1')

    // chat seed: noa has 2 unread messages from itay, none from nadav
    check('noa chat badge shows 2 unread', (await navBadge(page, 'chat')) === '2')
    await visit(page, '/chat', 'איתי לוי')
    const itayItem = page.locator('.chat-item', { hasText: 'איתי לוי' })
    check('conversation list: itay has unread counter 2', (await itayItem.locator('.chat-unread').textContent().catch(() => '')) === '2')
    check('conversation list: nadav has no unread counter', (await page.locator('.chat-item', { hasText: 'נדב כהן' }).locator('.chat-unread').count()) === 0)
    await itayItem.click()
    check('noa opens the chat with itay (history)', await hasText(page, 'אפשר גם רק קפה'))
    check('opening the chat clears the unread counter', await waitFor(async () => (await itayItem.locator('.chat-unread').count()) === 0))
    check('opening the chat clears the chat badge', await waitFor(async () => (await navBadge(page, 'chat')) === ''))
    check('profile pane shows shared interests', await hasText(page, 'תחומי עניין משותפים'))
    problems.push(...p1)
    await ctx.close()

    // ---- 2. two users at once (separate contexts = separate storage, like incognito) ----
    const ctxA = await browser.newContext()
    const ctxB = await browser.newContext()
    const maya = await ctxA.newPage()
    const eitan = await ctxB.newPage()
    const pA = watch(maya, 'maya')
    const pB = watch(eitan, 'eitan')

    await login(maya, USERS.maya)
    await login(eitan, USERS.eitan)
    await eitan.goto(`${BASE}/search`, { waitUntil: 'domcontentloaded' })
    await hasText(eitan, 'נמצאו')
    await eitan.waitForTimeout(1500) // let eitan's socket connect

    // T12/T13: maya likes eitan -> success text for maya, live toast for eitan
    await maya.goto(`${BASE}/users/${USERS.eitan.id}`, { waitUntil: 'domcontentloaded' })
    check(`maya opens eitan's profile`, await hasText(maya, USERS.eitan.name))
    await maya.getByRole('button', { name: '❤️ שלח לייק' }).click()
    check('maya sees "לייק נשלח בהצלחה!"', await hasText(maya, 'לייק נשלח בהצלחה!'))
    check('eitan gets the live toast', await hasText(eitan, `קיבלת לייק מ-${USERS.maya.name}`))
    check('eitan nav badge shows 1', (await eitan.locator('.navbar-links [data-badge="likes"]').first().textContent().catch(() => '')) === '1')

    // T14: eitan likes back -> match modal for both
    await eitan.goto(`${BASE}/users/${USERS.maya.id}`, { waitUntil: 'domcontentloaded' })
    check(`eitan sees "החזר לייק" on maya's profile`, await hasText(eitan, 'החזר לייק'))
    await eitan.getByRole('button', { name: '❤️ החזר לייק' }).click()
    check('eitan sees the match modal', await hasText(eitan, "It's a Match!"))
    check('maya sees the match modal (live)', await hasText(maya, "It's a Match!"))
    await eitan.getByRole('button', { name: 'לרשימת ההתאמות' }).click()
    check('eitan /matches lists maya', await hasText(eitan, USERS.maya.name))
    await maya.keyboard.press('Escape')
    await maya.goto(`${BASE}/matches`, { waitUntil: 'domcontentloaded' })
    check('maya /matches lists eitan', await hasText(maya, USERS.eitan.name))

    // ---- 3. chat (requirements 16-21) ----
    // T16: eitan cannot open a chat that is not his, nor one with a user he has no match with
    // (the browser logs the expected 404 responses, so eitan's console is muted here)
    muted.add(eitan)
    await eitan.goto(`${BASE}/chat/1`, { waitUntil: 'domcontentloaded' })
    check('T16 eitan /chat/1 (not his match) is refused', await hasText(eitan, "הצ'אט לא נמצא או שאין לך התאמה"))
    await eitan.goto(`${BASE}/chat/with/2`, { waitUntil: 'domcontentloaded' })
    check('T16 eitan /chat/with/noa (no match) is refused', await hasText(eitan, "ניתן לפתוח צ'אט רק עם משתמש שיש לך התאמה"))
    await eitan.goto(`${BASE}/search`, { waitUntil: 'domcontentloaded' })
    await hasText(eitan, 'נמצאו')
    muted.delete(eitan)
    await eitan.waitForTimeout(1500) // eitan is online but NOT in the chat window

    // maya opens the chat from the matches list
    await maya.locator('.match-card', { hasText: USERS.eitan.name }).getByRole('link', { name: /פתח צ'אט/ }).click()
    const opened = await waitFor(async () => /\/chat\/\d+$/.test(maya.url()))
    const matchId = Number(maya.url().split('/').pop())
    check('T16 maya opens the chat from /matches', opened && (await hasText(maya, 'עדיין אין הודעות')), `match ${matchId}`)

    const input = maya.getByLabel('הודעה', { exact: true })
    const sendBtn = maya.getByRole('button', { name: 'שלח', exact: true })

    await input.fill('   ')
    await sendBtn.click()
    check('empty message shows "לא ניתן לשלוח הודעה ריקה"', await hasText(maya, 'לא ניתן לשלוח הודעה ריקה'))

    // T17 + T19: text message while eitan is not in the chat -> toast + badge, is_read = 0
    await input.fill('שלום איתן, מה שלומך?')
    await sendBtn.click()
    check('T17 maya sees her text bubble', await hasText(maya, 'שלום איתן, מה שלומך?'))
    check('T17 single tick (not read yet)', await waitFor(async () => (await maya.locator('.bubble-mine .ticks').first().getAttribute('data-read')) === '0'))
    check('T19 eitan gets the live message toast', await hasText(eitan, `הודעה חדשה מ-${USERS.maya.name}`))
    check('T19 eitan chat badge shows 1', await waitFor(async () => (await navBadge(eitan, 'chat')) === '1'))
    check('T19 the row is unread (is_read = 0)', (await apiFrom(eitan, '/chats/unread/count')).total === 1)

    // T18: an emoji from the picker, then an image
    await maya.getByRole('button', { name: "בחירת אימוג'י" }).click()
    await maya.locator('.emoji-picker').getByRole('button', { name: '😍' }).click()
    await sendBtn.click()
    check('T18 maya sees the emoji bubble', await waitFor(async () => (await maya.locator('.bubble-emoji').count()) === 1))
    await maya.locator('.chat-composer input[type="file"]').setInputFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: PNG })
    check('T18 maya sees the image bubble', await imageLoaded(maya.locator('.bubble-image img').first()))
    check('T19 eitan chat badge shows 3', await waitFor(async () => (await navBadge(eitan, 'chat')) === '3'))

    // T20: eitan opens the conversation -> everything read, maya's ticks turn ✓✓ live
    await eitan.goto(`${BASE}/chat/${matchId}`, { waitUntil: 'domcontentloaded' })
    check('T17 eitan sees the text', await hasText(eitan, 'שלום איתן, מה שלומך?'))
    await eitan.locator('.bubble-image').first().waitFor({ timeout: TIMEOUT }).catch(() => {})
    const types = await eitan.locator('.chat-messages .bubble').evaluateAll((els) => els.map((e) => e.dataset.type).join(','))
    check('T18 eitan sees text, emoji, image in order', types === 'text,emoji,image', types)
    check('T18 eitan can load the private image', await imageLoaded(eitan.locator('.bubble-image img').first()))
    check('T20 maya sees ✓✓ on all 3 (live)', await waitFor(async () => (await maya.locator('.bubble-mine .ticks[data-read="1"]').count()) === 3))
    check('T20 eitan chat badge cleared', await waitFor(async () => (await navBadge(eitan, 'chat')) === ''))
    check('T20 no unread left for eitan', (await apiFrom(eitan, '/chats/unread/count')).total === 0)

    const saved = await apiFrom(maya, `/chats/${matchId}`)
    const rows = saved.messages || []
    check(
      'T17/T18 Messages rows: types, sender, receiver, image_url',
      rows.length === 3 &&
        rows.map((m) => m.message_type).join(',') === 'text,emoji,image' &&
        rows.every((m) => m.sender_id === USERS.maya.id && m.receiver_id === USERS.eitan.id && m.match_id === matchId) &&
        rows[1].message_text === '😍' &&
        rows[2].message_text === null &&
        /^\/uploads\/messages\/m\d+-/.test(rows[2].image_url || ''),
    )
    const publicImage = await maya.request.get(`${BASE}${rows[2]?.image_url}`).catch(() => null)
    check('chat image is not public under /uploads', publicImage?.status() === 404, `HTTP ${publicImage?.status()}`)

    // typing indicator, then a reply while maya is IN the chat: no toast, read at once
    await eitan.getByLabel('הודעה', { exact: true }).pressSequentially('היי', { delay: 50 })
    check('maya sees the typing indicator', await hasText(maya, `${USERS.eitan.name} מקליד/ה...`))
    await eitan.getByLabel('הודעה', { exact: true }).fill('היי מאיה! 😊')
    await eitan.getByRole('button', { name: 'שלח', exact: true }).click()
    check('T17 maya receives the reply live', await hasText(maya, 'היי מאיה! 😊'))
    check('reply is read at once (maya is in the chat)', await waitFor(async () => (await eitan.locator('.bubble-mine .ticks[data-read="1"]').count()) === 1))
    check('no toast for maya (she is in the chat)', (await maya.locator('.toast', { hasText: 'הודעה חדשה' }).count()) === 0)
    check('maya chat badge stays empty', (await navBadge(maya, 'chat')) === '')

    // network error (UC-005)
    muted.add(maya)
    await maya.route('**/api/chats/*/messages', (route) => route.abort())
    await input.fill('בדיקת תקשורת')
    await sendBtn.click()
    check('network error shows "שגיאת תקשורת, נסה שוב"', await hasText(maya, 'שגיאת תקשורת, נסה שוב'))
    await maya.unroute('**/api/chats/*/messages')
    await input.fill('')
    await maya.waitForTimeout(300)
    muted.delete(maya)

    // T21: log out, log in again, open the conversation -> the full history in time order
    await maya.getByRole('button', { name: 'התנתקות' }).click()
    await maya.waitForURL('**/auth', { timeout: TIMEOUT }).catch(() => {})
    await login(maya, USERS.maya)
    await maya.goto(`${BASE}/chat`, { waitUntil: 'domcontentloaded' })
    await maya.locator('.chat-item', { hasText: USERS.eitan.name }).click()
    const bubbles = maya.locator('.chat-messages .bubble')
    check('T21 history after re-login', await waitFor(async () => (await bubbles.count()) === 4))
    const ids = await maya.locator('.chat-messages .bubble').evaluateAll((els) => els.map((e) => Number(e.dataset.messageId)))
    check('T21 all 4 messages, in time order', ids.length === 4 && ids.every((id, i) => i === 0 || id > ids[i - 1]), ids.join(','))
    check('T21 the failed message was not saved', (await maya.getByText('בדיקת תקשורת').count()) === 0)

    // ---- 4. report a user (requirement 28, UC-006) ----
    // T28: maya reports eitan from /matches; the Reports row has reporter_id, reported_id and the chosen reason.
    const reportPosts = []
    maya.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/api/reports') && reportPosts.push(r))
    await maya.goto(`${BASE}/matches`, { waitUntil: 'domcontentloaded' })
    const eitanCard = maya.locator('.match-card', { hasText: USERS.eitan.name })
    await eitanCard.getByRole('button', { name: /דווח על משתמש/ }).click()
    const dialog = maya.getByRole('dialog')
    check('T28 the report form opens', await hasText(maya, `דיווח על ${USERS.eitan.name}`))
    const submitReport = dialog.getByRole('button', { name: 'שלח דיווח' })
    await submitReport.click()
    check('T28 no reason -> "נא למלא סיבת דיווח"', await hasText(maya, 'נא למלא סיבת דיווח'))
    await dialog.getByText('אחר', { exact: true }).click()
    await submitReport.click()
    check('T28 "אחר" without details is refused, nothing sent', (await hasText(maya, 'נא למלא סיבת דיווח')) && reportPosts.length === 0)
    await dialog.getByText('הטרדה', { exact: true }).click()
    const [reportRes] = await Promise.all([
      maya.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/reports'), { timeout: TIMEOUT }),
      submitReport.click(),
    ])
    const saved28 = (await reportRes.json().catch(() => ({}))).report || {}
    check('T28 maya sees "דיווח נשלח בהצלחה"', await hasText(maya, 'דיווח נשלח בהצלחה'))
    check(
      'T28 Reports row: reporter_id, reported_id, chosen reason, status open',
      reportRes.status() === 201 &&
        saved28.reporter_id === USERS.maya.id &&
        saved28.reported_id === USERS.eitan.id &&
        saved28.reason === 'הטרדה' &&
        saved28.status === 'open',
      JSON.stringify(saved28),
    )
    await dialog.getByRole('button', { name: 'סגירה' }).click()
    check('T28 the card now says "דיווחת על משתמש זה"', await hasText(maya, 'דיווחת על משתמש זה'))
    await maya.reload({ waitUntil: 'domcontentloaded' })
    check('T28 still "דיווחת" after reload (GET /reports/status)', await hasText(maya, 'דיווחת על משתמש זה'))
    // the browser logs the expected 4xx responses, so maya's console is muted here
    muted.add(maya)
    const again = await apiPost(maya, '/reports', { reported_id: USERS.eitan.id, reason: 'הטרדה' })
    check('T28 a second open report is refused (409 ALREADY_REPORTED)', again.status === 409 && again.body.code === 'ALREADY_REPORTED')
    const self = await apiPost(maya, '/reports', { reported_id: USERS.maya.id, reason: 'הטרדה' })
    check('T28 reporting yourself is refused', self.status === 400 && self.body.code === 'CANNOT_REPORT_SELF')
    await maya.waitForTimeout(300)
    muted.delete(maya)
    const chatAfter = await apiFrom(maya, `/chats/${matchId}`)
    check('T28 the report does not change the match or the chat', chatAfter.match?.available === true && chatAfter.total === 4)

    // ---- 5. admin area (requirements 23-27, 29) + email verification (UC-001) ----
    // maya and eitan stay logged in (their sockets count as online and get dropped live when blocked).
    db = await mysql.createConnection({ ...serverConfig.db, charset: 'utf8mb4', dateStrings: true })
    await adminSection(browser, problems, { maya, eitan })

    problems.push(...pA, ...pB)
    await ctxA.close()
    await ctxB.close()
  } finally {
    await db?.end().catch(() => {})
    await browser.close()
  }

  check('no console errors, page errors or 5xx', problems.length === 0, problems.length ? `${problems.length} found` : '')
  problems.forEach((p) => console.log('   ' + p))
  console.log(`\n${failures === 0 ? 'SMOKE OK' : `SMOKE FAILED: ${failures} check(s)`}`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error('SMOKE ERROR:', err.message)
  process.exit(1)
})
