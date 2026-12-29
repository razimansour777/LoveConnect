// AppError and the { ok:false, code, message } error body with the Hebrew text for each code.
const messages = require('../data/messages.json');

// Throw an AppError from any route; the final error handler in index.js turns it into
// { ok:false, code, message } with the Hebrew text from data/messages.json.
class AppError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function errorBody(code) {
  return { ok: false, code, message: messages.errors[code] || messages.errors.SERVER_ERROR };
}

module.exports = { AppError, errorBody };
