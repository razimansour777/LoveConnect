// Server settings from .env (port, database, JWT, tokens, mail mode) and the rate limits per area.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const config = {
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  jwtRememberExpiresIn: process.env.JWT_REMEMBER_EXPIRES_IN || '30d',
  resetTokenExpires: process.env.RESET_TOKEN_EXPIRES || '15m',
  verifyTokenExpires: process.env.VERIFY_TOKEN_EXPIRES || '24h',
  bcryptRounds: 10,
  mail: {
    mode: process.env.MAIL_MODE || 'ethereal', // ethereal | gmail | console
    from: process.env.MAIL_FROM || 'LoveConnect <no-reply@loveconnect.local>',
    gmailUser: process.env.GMAIL_USER || '',
    gmailAppPassword: process.env.GMAIL_APP_PASSWORD || '',
  },
  // express-rate-limit settings. skipSuccessful = only failed requests count.
  // perUser = counted per logged-in user (the route must run requireAuth first); otherwise per IP.
  rateLimits: {
    login: { windowMinutes: 15, max: 10, skipSuccessful: true },
    register: { windowMinutes: 60, max: 10, skipSuccessful: false },
    forgotPassword: { windowMinutes: 15, max: 5, skipSuccessful: false },
    verifyEmail: { windowMinutes: 15, max: 20, skipSuccessful: false },
    messages: { windowMinutes: 1, max: 30, skipSuccessful: false, perUser: true, code: 'TOO_MANY_MESSAGES' },
    chatImages: { windowMinutes: 10, max: 20, skipSuccessful: false, perUser: true, code: 'TOO_MANY_MESSAGES' },
    reports: { windowMinutes: 60, max: 10, skipSuccessful: false, perUser: true, code: 'TOO_MANY_REPORTS' },
    // /api/admin: changes (block, unblock, delete, report handling) and page loads, per admin.
    adminActions: { windowMinutes: 10, max: 60, skipSuccessful: false, perUser: true, code: 'TOO_MANY_ADMIN_ACTIONS' },
    adminReads: { windowMinutes: 1, max: 120, skipSuccessful: false, perUser: true, code: 'TOO_MANY_REQUESTS' },
  },
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'loveconnect',
  },
  uploadsDir: path.join(__dirname, 'uploads'),
};

if (!config.jwtSecret) {
  console.warn('[config] JWT_SECRET is missing in server/.env');
}

module.exports = config;
