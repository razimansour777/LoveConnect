// Usage: npm run db:reset   (node seed.js --reset)
// Drops and recreates ONLY the `loveconnect` database, runs schema.sql, inserts the seed users,
// the seed likes (and the matches they make), the seed chat messages, the seed reports, and empties server/uploads/profiles/
// and server/uploads/messages/ (files only; the folders themselves are kept).
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const config = require('./config');
const options = require('./data/options.json');
const rules = require('./data/validation.json');
const seedUsers = require('./data/seed_users.json');
const seedLikes = require('./data/seed_likes.json');
const seedMessages = require('./data/seed_messages.json');
const seedReports = require('./data/seed_reports.json');
const { prepareText } = require('./utils/chat');
const { prepareReport, STATUSES, OPEN_STATUSES } = require('./utils/reports');

const DB_NAME = 'loveconnect';
const PROFILES_DIR = path.join(config.uploadsDir, 'profiles');
const MESSAGES_DIR = path.join(config.uploadsDir, 'messages');

function validateUser(u) {
  const values = (list) => list.map((o) => o.value);
  const errors = [];
  if (u.gender && !values(options.genders).includes(u.gender)) errors.push(`gender "${u.gender}"`);
  if (u.location && !options.cities.includes(u.location)) errors.push(`location "${u.location}"`);
  if (!values(options.account_types).includes(u.account_type)) errors.push(`account_type "${u.account_type}"`);
  if (u.age != null && (!Number.isInteger(u.age) || u.age < rules.age.min || u.age > rules.age.max)) {
    errors.push(`age ${u.age}`);
  }
  for (const i of u.interests) {
    if (!values(options.interests).includes(i)) errors.push(`interest "${i}"`);
  }
  if (u.interests.length > rules.interests.max_count) errors.push(`${u.interests.length} interests`);
  if (u.joined_days_ago != null && !(Number.isInteger(u.joined_days_ago) && u.joined_days_ago >= 0)) {
    errors.push(`joined_days_ago ${u.joined_days_ago}`);
  }
  if (errors.length) throw new Error(`Invalid seed user ${u.username}: ${errors.join(', ')}`);
}

// Same rules as POST /api/likes: regular, unblocked users, no self-likes, no duplicates.
// The clean pair must stay untouched for the live tests.
function validateLikes() {
  const byName = new Map(seedUsers.map((u) => [u.username, u]));
  const clean = new Set(seedLikes.clean_pair);
  const seen = new Set();
  for (const l of seedLikes.likes) {
    const s = byName.get(l.sender);
    const r = byName.get(l.receiver);
    const where = `seed like ${l.sender} -> ${l.receiver}`;
    if (!s || !r) throw new Error(`${where}: unknown user`);
    if (s === r) throw new Error(`${where}: self like`);
    for (const u of [s, r]) {
      if (u.account_type !== 'user' || u.is_blocked) throw new Error(`${where}: ${u.username} is not a regular active user`);
      if (clean.has(u.username)) throw new Error(`${where}: ${u.username} is in clean_pair`);
    }
    const key = `${l.sender}>${l.receiver}`;
    if (seen.has(key)) throw new Error(`${where}: duplicate`);
    seen.add(key);
    if (!(Number.isInteger(l.days_ago) && l.days_ago >= 0)) throw new Error(`${where}: days_ago`);
  }
}

// Seed messages: only between a seed match (not the clean pair), sent by one of the two,
// valid text (same rules as the chat API) and sent after the match was made.
function validateMessages() {
  const likeDays = new Map(seedLikes.likes.map((l) => [`${l.sender}>${l.receiver}`, l.days_ago]));
  const clean = new Set(seedLikes.clean_pair);
  const pairs = new Set();
  for (const c of seedMessages.conversations) {
    const [a, b] = c.users || [];
    const where = `seed conversation ${a} <-> ${b}`;
    if (!likeDays.has(`${a}>${b}`) || !likeDays.has(`${b}>${a}`)) throw new Error(`${where}: not a seed match`);
    if (clean.has(a) || clean.has(b)) throw new Error(`${where}: uses the clean pair`);
    const key = [a, b].sort().join('|');
    if (pairs.has(key)) throw new Error(`${where}: duplicate conversation`);
    pairs.add(key);
    const matchMinutes = Math.min(likeDays.get(`${a}>${b}`), likeDays.get(`${b}>${a}`)) * 24 * 60;
    for (const m of c.messages) {
      const at = `${where}, message "${String(m.text).slice(0, 20)}"`;
      if (m.from !== a && m.from !== b) throw new Error(`${at}: sender is not in the conversation`);
      const prepared = prepareText(m.text);
      if (prepared.code) throw new Error(`${at}: ${prepared.code}`);
      if (!(Number.isInteger(m.minutes_ago) && m.minutes_ago >= 0 && m.minutes_ago < matchMinutes)) {
        throw new Error(`${at}: minutes_ago must be after the match`);
      }
      if (typeof m.read !== 'boolean') throw new Error(`${at}: read must be true or false`);
    }
  }
}

// Seed reports: same rules as POST /api/reports (regular users, no self-reports, reasons from the list,
// at most one open report per reporter and reported user). The live-test users never appear, so the
// smoke test starts clean. Open reports have no admin_notes/resolved_at; closed ones have both.
// Reporting a blocked user is allowed here only for a closed report (the admin already blocked them).
const REPORT_FREE_USERS = new Set([...seedLikes.clean_pair, 'noa_levi']);

function validateReports() {
  const byName = new Map(seedUsers.map((u) => [u.username, u]));
  const openPairs = new Set();
  for (const r of seedReports.reports) {
    const where = `seed report ${r.reporter} -> ${r.reported}`;
    const reporter = byName.get(r.reporter);
    const reported = byName.get(r.reported);
    if (!reporter || !reported) throw new Error(`${where}: unknown user`);
    if (reporter === reported) throw new Error(`${where}: self report`);
    for (const u of [reporter, reported]) {
      if (u.account_type !== 'user') throw new Error(`${where}: ${u.username} is not a regular user`);
      if (REPORT_FREE_USERS.has(u.username)) throw new Error(`${where}: ${u.username} must stay out of seed reports`);
    }
    if (reporter.is_blocked) throw new Error(`${where}: the reporter is blocked`);
    if (prepareReport(r.reason, r.details).code) throw new Error(`${where}: ${prepareReport(r.reason, r.details).code}`);
    if (!STATUSES.has(r.status)) throw new Error(`${where}: status "${r.status}"`);
    if (!(Number.isInteger(r.days_ago) && r.days_ago >= 0)) throw new Error(`${where}: days_ago`);
    const open = OPEN_STATUSES.includes(r.status);
    if (open) {
      if (r.admin_notes || r.resolved_days_ago != null) throw new Error(`${where}: an open report has no admin_notes/resolved_at`);
      if (reported.is_blocked) throw new Error(`${where}: open report on a blocked user`);
      const key = `${r.reporter}>${r.reported}`;
      if (openPairs.has(key)) throw new Error(`${where}: two open reports`);
      openPairs.add(key);
    } else if (
      !r.admin_notes ||
      !(Number.isInteger(r.resolved_days_ago) && r.resolved_days_ago >= 0 && r.resolved_days_ago <= r.days_ago)
    ) {
      throw new Error(`${where}: a closed report needs admin_notes and resolved_days_ago (after days_ago)`);
    }
  }
}

async function insertReports(conn) {
  const [users] = await conn.query('SELECT user_id, username FROM Users');
  const id = new Map(users.map((u) => [u.username, u.user_id]));
  const ordered = [...seedReports.reports].sort((a, b) => b.days_ago - a.days_ago);
  for (const r of ordered) {
    const { reason } = prepareReport(r.reason, r.details);
    await conn.query(
      `INSERT INTO Reports (reporter_id, reported_id, reason, status, admin_notes, created_at, resolved_at)
       VALUES (?, ?, ?, ?, ?, NOW() - INTERVAL ? DAY, IF(? IS NULL, NULL, NOW() - INTERVAL ? DAY))`,
      [id.get(r.reporter), id.get(r.reported), reason, r.status, r.admin_notes ?? null, r.days_ago,
        r.resolved_days_ago ?? null, r.resolved_days_ago ?? 0]
    );
  }
  const open = seedReports.reports.filter((r) => OPEN_STATUSES.includes(r.status)).length;
  return { total: seedReports.reports.length, open };
}

// Inserts the seed messages oldest first, so message_id follows created_at.
async function insertMessages(conn) {
  const [users] = await conn.query('SELECT user_id, username FROM Users');
  const id = new Map(users.map((u) => [u.username, u.user_id]));
  let total = 0;
  let unread = 0;
  for (const c of seedMessages.conversations) {
    const [a, b] = c.users.map((u) => id.get(u));
    const [[match]] = await conn.query(
      'SELECT match_id FROM Matches WHERE user1_id = LEAST(?, ?) AND user2_id = GREATEST(?, ?)',
      [a, b, a, b]
    );
    const ordered = [...c.messages].sort((x, y) => y.minutes_ago - x.minutes_ago);
    for (const m of ordered) {
      const sender = id.get(m.from);
      const receiver = sender === a ? b : a;
      const { text, type } = prepareText(m.text);
      await conn.query(
        `INSERT INTO Messages (match_id, sender_id, receiver_id, message_text, message_type, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW() - INTERVAL ? MINUTE)`,
        [match.match_id, sender, receiver, text, type, m.read ? 1 : 0, m.minutes_ago]
      );
      total++;
      if (!m.read) unread++;
    }
  }
  return { conversations: seedMessages.conversations.length, total, unread };
}

// Deletes regular files directly inside dir (not dotfiles, not sub-folders). Returns the count.
function emptyFolder(dir) {
  if (!fs.existsSync(dir)) return 0;
  let removed = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith('.')) continue;
    fs.unlinkSync(path.join(dir, entry.name));
    removed++;
  }
  return removed;
}

async function insertLikesAndMatches(conn) {
  const [users] = await conn.query('SELECT user_id, username FROM Users');
  const id = new Map(users.map((u) => [u.username, u.user_id]));
  const daysAgo = new Map();

  for (const l of seedLikes.likes) {
    const [s, r] = [id.get(l.sender), id.get(l.receiver)];
    await conn.query('INSERT INTO Likes (sender_id, receiver_id, created_at) VALUES (?, ?, NOW() - INTERVAL ? DAY)', [
      s,
      r,
      l.days_ago,
    ]);
    daysAgo.set(`${s}>${r}`, l.days_ago);
  }

  // A pair that liked each other is a match (smaller user id first), dated at the second like.
  let matches = 0;
  for (const [key, days] of daysAgo) {
    const [s, r] = key.split('>').map(Number);
    if (s > r || !daysAgo.has(`${r}>${s}`)) continue; // handle each mutual pair once
    const matchDays = Math.min(days, daysAgo.get(`${r}>${s}`));
    await conn.query('INSERT INTO Matches (user1_id, user2_id, created_at) VALUES (?, ?, NOW() - INTERVAL ? DAY)', [
      s,
      r,
      matchDays,
    ]);
    matches++;
  }
  return { likes: seedLikes.likes.length, matches };
}

async function main() {
  if (!process.argv.includes('--reset')) {
    console.log('This script deletes the loveconnect database. Run with --reset (npm run db:reset).');
    process.exit(1);
  }
  if (config.db.database !== DB_NAME) {
    throw new Error(`DB_NAME in .env is "${config.db.database}". This script only works on "${DB_NAME}".`);
  }

  seedUsers.forEach(validateUser);
  validateLikes();
  validateMessages();
  validateReports();

  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  try {
    console.log(`Dropping database ${DB_NAME} (if it exists)...`);
    await conn.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);
    await conn.query(`CREATE DATABASE \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);

    console.log('Running schema.sql...');
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await conn.query(schema);

    console.log(`Inserting ${seedUsers.length} users...`);
    for (const u of seedUsers) {
      const passwordHash = await bcrypt.hash(u.password, config.bcryptRounds);
      await conn.query(
        `INSERT INTO Users
          (email, username, password_hash, full_name, age, gender, location, bio, interests, account_type,
           is_blocked, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW() - INTERVAL ? DAY)`,
        [
          u.email,
          u.username,
          passwordHash,
          u.full_name,
          u.age,
          u.gender,
          u.location,
          u.bio,
          u.interests.length ? u.interests.join(',') : null,
          u.account_type,
          u.is_blocked ? 1 : 0,
          u.joined_days_ago ?? 0,
        ]
      );
    }

    const [[c]] = await conn.query(
      `SELECT COUNT(*) AS total, SUM(account_type = 'admin') AS admins, SUM(is_blocked = 1) AS blocked FROM Users`
    );
    console.log(`Users in ${DB_NAME}: ${c.total} (admins: ${c.admins}, blocked: ${c.blocked})`);

    const { likes, matches } = await insertLikesAndMatches(conn);
    console.log(`Likes: ${likes}, Matches: ${matches} (clean pair for live tests: ${seedLikes.clean_pair.join(' + ')})`);

    const msg = await insertMessages(conn);
    console.log(`Messages: ${msg.total} in ${msg.conversations} conversations (${msg.unread} unread)`);

    const rep = await insertReports(conn);
    console.log(`Reports: ${rep.total} (${rep.open} open or in review)`);
  } finally {
    await conn.end();
  }

  console.log(`Removed ${emptyFolder(PROFILES_DIR)} file(s) from uploads/profiles/`);
  console.log(`Removed ${emptyFolder(MESSAGES_DIR)} file(s) from uploads/messages/`);
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
