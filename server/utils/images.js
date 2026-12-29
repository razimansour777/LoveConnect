// Image files: type detection by magic bytes, saving with a unique name, safe deletion.
// Profile images (uploads/profiles/) are public; chat images (uploads/messages/) are served only
// through GET /api/chats/images/:name to the two members of the match.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');
const rules = require('../data/validation.json');

const PROFILES_DIR = path.join(config.uploadsDir, 'profiles');
const PROFILES_URL = '/uploads/profiles/';
const MESSAGES_DIR = path.join(config.uploadsDir, 'messages');
const MESSAGES_URL = '/uploads/messages/';
// m<match_id>-<timestamp>-<32 hex>.<ext>  (the random part makes names impossible to guess)
const CHAT_IMAGE_NAME = /^m(\d+)-\d+-[0-9a-f]{32}\.(jpg|png|webp)$/;

fs.mkdirSync(PROFILES_DIR, { recursive: true });
fs.mkdirSync(MESSAGES_DIR, { recursive: true });

// Looks at the file's first bytes, never at its name or the browser-reported type.
// Returns 'jpg' | 'png' | 'webp' | 'heic' | null.
function detectImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12);
    if (['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)) return 'heic';
  }
  return null;
}

function isAllowedType(type) {
  return rules.image.types.includes(type);
}

// Writes the buffer as user-<id>-<timestamp>-<random>.<ext> and returns its relative URL.
async function saveProfileImage(userId, buffer, ext) {
  const name = `user-${userId}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  await fs.promises.writeFile(path.join(PROFILES_DIR, name), buffer, { flag: 'wx' });
  return PROFILES_URL + name;
}

// Deletes a file given its /uploads/profiles/<name> URL. Only plain names inside the folder; never throws.
async function deleteProfileImage(url) {
  if (!url || !url.startsWith(PROFILES_URL)) return;
  const name = url.slice(PROFILES_URL.length);
  if (!name || name !== path.basename(name) || name.startsWith('.')) return;
  try {
    await fs.promises.unlink(path.join(PROFILES_DIR, name));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('[images] could not delete', name, err.message);
  }
}

// Writes a chat image and returns its /uploads/messages/<name> URL (stored in Messages.image_url).
async function saveChatImage(matchId, buffer, ext) {
  const name = `m${matchId}-${Date.now()}-${crypto.randomBytes(16).toString('hex')}.${ext}`;
  await fs.promises.writeFile(path.join(MESSAGES_DIR, name), buffer, { flag: 'wx' });
  return MESSAGES_URL + name;
}

async function deleteChatImage(url) {
  const name = url?.startsWith(MESSAGES_URL) ? url.slice(MESSAGES_URL.length) : '';
  if (!CHAT_IMAGE_NAME.test(name)) return;
  try {
    await fs.promises.unlink(path.join(MESSAGES_DIR, name));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('[images] could not delete', name, err.message);
  }
}

// A requested chat image name -> { matchId, url, file } or null when it is not a plain, valid name.
function chatImageFile(name) {
  const m = typeof name === 'string' && name === path.basename(name) ? CHAT_IMAGE_NAME.exec(name) : null;
  if (!m) return null;
  return { matchId: Number(m[1]), url: MESSAGES_URL + name, file: path.join(MESSAGES_DIR, name) };
}

module.exports = {
  detectImageType,
  isAllowedType,
  saveProfileImage,
  deleteProfileImage,
  saveChatImage,
  deleteChatImage,
  chatImageFile,
  PROFILES_DIR,
};
