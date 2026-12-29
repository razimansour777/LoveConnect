// JWT helpers for the three token kinds: login, password reset (single use) and email verification.
const jwt = require('jsonwebtoken');
const config = require('../config');

// Login token: { user_id, purpose:'auth' }, signed with JWT_SECRET.
function signAuthToken(userId, remember = false) {
  return jwt.sign({ user_id: userId, purpose: 'auth' }, config.jwtSecret, {
    expiresIn: remember ? config.jwtRememberExpiresIn : config.jwtExpiresIn,
  });
}

function verifyAuthToken(token) {
  const payload = jwt.verify(token, config.jwtSecret);
  if (payload.purpose !== 'auth') throw new Error('wrong token purpose');
  return payload;
}

// Reset token: signed with JWT_SECRET + the user's CURRENT password_hash.
// When the password changes the hash changes, so the same link stops verifying (single use).
function signResetToken(userId, passwordHash) {
  return jwt.sign({ user_id: userId, purpose: 'reset' }, config.jwtSecret + passwordHash, {
    expiresIn: config.resetTokenExpires,
  });
}

// Reads user_id WITHOUT verifying, only to know whose password_hash to verify with.
function peekResetUserId(token) {
  const payload = jwt.decode(token);
  return payload && payload.purpose === 'reset' && Number.isInteger(payload.user_id) ? payload.user_id : null;
}

function verifyResetToken(token, passwordHash) {
  const payload = jwt.verify(token, config.jwtSecret + passwordHash);
  if (payload.purpose !== 'reset') throw new Error('wrong token purpose');
  return payload;
}

// Email verification token (the link in the welcome email): { user_id, email, purpose:'verify' }.
// Bound to the email it was sent to; single use is enforced by the verify_email row in Activity_Logs.
function signVerifyToken(userId, email) {
  return jwt.sign({ user_id: userId, email, purpose: 'verify' }, config.jwtSecret, {
    expiresIn: config.verifyTokenExpires,
  });
}

function verifyVerifyToken(token) {
  const payload = jwt.verify(token, config.jwtSecret);
  if (payload.purpose !== 'verify' || !Number.isInteger(payload.user_id)) throw new Error('wrong token purpose');
  return payload;
}

module.exports = {
  signAuthToken,
  verifyAuthToken,
  signResetToken,
  peekResetUserId,
  verifyResetToken,
  signVerifyToken,
  verifyVerifyToken,
};
