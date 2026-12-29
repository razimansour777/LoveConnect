// /api/profile: my own profile, edit it, upload or remove the profile image.
const express = require('express');
const multer = require('multer');
const pool = require('../db');
const messages = require('../data/messages.json');
const rules = require('../data/validation.json');
const { detectImageType, isAllowedType, saveProfileImage, deleteProfileImage } = require('../utils/images');
const { AppError } = require('../utils/errors');
const { logAction } = require('../utils/logs');
const { SELF_COLUMNS, toSelf, isProfileComplete } = require('../utils/profile');
const v = require('../utils/validation');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const EDITABLE = ['full_name', 'age', 'gender', 'location', 'bio', 'interests'];

async function loadSelf(userId) {
  const [rows] = await pool.query(`SELECT ${SELF_COLUMNS} FROM Users WHERE user_id = ?`, [userId]);
  return rows[0];
}

// GET /api/profile/me -> { ok, user }   (own view for the edit form; not logged)
router.get('/me', (req, res) => {
  res.json({ ok: true, user: toSelf(req.user) });
});

// PUT /api/profile/me  { full_name, age, gender, location, bio, interests[] } -> { ok, message, user }
// Replaces all editable fields, so the DB row matches exactly what the form showed.
router.put('/me', async (req, res) => {
  const body = req.body || {};
  const { full_name, gender, location } = body;

  if (!v.isFilled(full_name, gender, location) || body.age === undefined || String(body.age).trim() === '') {
    throw new AppError(400, 'MISSING_FIELDS');
  }
  const cleanName = full_name.trim();
  if (!v.isFullName(cleanName)) throw new AppError(400, 'INVALID_FULL_NAME');
  const age = v.parseAge(body.age);
  if (age === null) throw new AppError(400, 'INVALID_AGE');
  if (!v.isGender(gender)) throw new AppError(400, 'INVALID_GENDER');
  if (!v.isCity(location)) throw new AppError(400, 'INVALID_CITY');
  if (body.bio != null && typeof body.bio !== 'string') throw new AppError(400, 'BAD_REQUEST');
  const bio = (body.bio || '').trim();
  if (!v.isBio(bio)) throw new AppError(400, 'BIO_TOO_LONG');
  const interests = v.parseInterests(body.interests);
  if (!interests) throw new AppError(400, 'INVALID_INTERESTS');

  const next = {
    full_name: cleanName,
    age,
    gender,
    location,
    bio: bio || null,
    interests: interests.join(','),
  };

  const before = req.user;
  await pool.query(
    'UPDATE Users SET full_name = ?, age = ?, gender = ?, location = ?, bio = ?, interests = ? WHERE user_id = ?',
    [next.full_name, next.age, next.gender, next.location, next.bio, next.interests, before.user_id]
  );

  const changed = EDITABLE.filter((f) => String(before[f] ?? '') !== String(next[f] ?? ''));
  await logAction(req, before.user_id, 'update_profile', { changed });

  const after = await loadSelf(before.user_id);
  await logIfCompleted(req, before, after);

  res.json({ ok: true, message: messages.success.PROFILE_SAVED, user: toSelf(after) });
});

// Logs complete_profile the first time the profile goes from incomplete to complete.
async function logIfCompleted(req, before, after) {
  if (!isProfileComplete(before) && isProfileComplete(after)) {
    await logAction(req, after.user_id, 'complete_profile');
  }
}

// ---------- profile image ----------

const upload = multer({
  storage: multer.memoryStorage(), // checked in memory before anything is written to disk
  limits: { fileSize: rules.image.max_mb * 1024 * 1024, files: 1 },
}).single('image');

async function uploadFailed(req, code, status = 400, extra = {}) {
  await logAction(req, req.user.user_id, 'upload_image_failed', { reason: code, ...extra });
  return new AppError(status, code);
}

// Runs multer and turns its errors (too large, wrong field) into our error shape + a log row.
function receiveImage(req, res, next) {
  upload(req, res, async (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      return next(await uploadFailed(req, tooLarge ? 'IMAGE_TOO_LARGE' : 'NO_IMAGE', tooLarge ? 413 : 400));
    }
    next(err);
  });
}

// POST /api/profile/me/image  multipart field "image" -> { ok, message, profile_image_url, user }
// Order: write new file -> update DB -> only then delete the old file.
router.post('/me/image', receiveImage, async (req, res) => {
  if (!req.file) throw await uploadFailed(req, 'NO_IMAGE');

  const type = detectImageType(req.file.buffer);
  const extra = { original_name: req.file.originalname.slice(0, 100), size: req.file.size };
  if (type === 'heic') throw await uploadFailed(req, 'HEIC_NOT_SUPPORTED', 400, extra);
  if (!isAllowedType(type)) throw await uploadFailed(req, 'INVALID_IMAGE_TYPE', 400, extra);

  const before = req.user;
  const url = await saveProfileImage(before.user_id, req.file.buffer, type);
  try {
    await pool.query('UPDATE Users SET profile_image_url = ? WHERE user_id = ?', [url, before.user_id]);
  } catch (err) {
    await deleteProfileImage(url);
    throw err;
  }
  if (before.profile_image_url && before.profile_image_url !== url) {
    await deleteProfileImage(before.profile_image_url);
  }

  await logAction(req, before.user_id, 'upload_image', {
    file: url,
    type,
    size: req.file.size,
    replaced: before.profile_image_url || null,
  });
  const after = await loadSelf(before.user_id);
  await logIfCompleted(req, before, after);

  res.json({ ok: true, message: messages.success.IMAGE_UPLOADED, profile_image_url: url, user: toSelf(after) });
});

// DELETE /api/profile/me/image -> { ok, message, user }
router.delete('/me/image', async (req, res) => {
  const old = req.user.profile_image_url;
  await pool.query('UPDATE Users SET profile_image_url = NULL WHERE user_id = ?', [req.user.user_id]);
  await deleteProfileImage(old);
  await logAction(req, req.user.user_id, 'remove_image', { file: old || null });
  const after = await loadSelf(req.user.user_id);
  res.json({ ok: true, message: messages.success.IMAGE_REMOVED, user: toSelf(after) });
});

module.exports = router;
