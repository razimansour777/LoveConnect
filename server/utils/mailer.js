// sendMail() hides which transport is used (MAIL_MODE in .env: ethereal | gmail | console).
// It never throws: on any failure it falls back to printing the mail to the server console.
const nodemailer = require('nodemailer');
const config = require('../config');
const messages = require('../data/messages.json');

let transporterPromise = null;

async function createTransporter() {
  const { mode, gmailUser, gmailAppPassword } = config.mail;
  if (mode === 'gmail') {
    if (!gmailUser || !gmailAppPassword) throw new Error('GMAIL_USER / GMAIL_APP_PASSWORD missing in .env');
    return nodemailer.createTransport({ service: 'gmail', auth: { user: gmailUser, pass: gmailAppPassword } });
  }
  if (mode === 'ethereal') {
    const account = await nodemailer.createTestAccount();
    console.log(`[mail] Ethereal test inbox: ${account.user} / ${account.pass} (login at https://ethereal.email)`);
    return nodemailer.createTransport({
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
      auth: { user: account.user, pass: account.pass },
    });
  }
  return null; // console mode
}

function getTransporter() {
  if (!transporterPromise) {
    transporterPromise = createTransporter().catch((err) => {
      transporterPromise = null; // try again next time
      throw err;
    });
  }
  return transporterPromise;
}

function printToConsole({ to, subject, link }, reason) {
  console.log(`[mail:console]${reason ? ` (${reason})` : ''} to=${to} subject="${subject}"`);
  if (link) console.log(`[mail:console] link: ${link}`);
}

// Fills {placeholders} from vars.
function fill(text, vars) {
  return text.replace(/\{(\w+)\}/g, (m, key) => (key in vars ? escapeHtml(String(vars[key])) : m));
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Hebrew RTL email built from a template in data/messages.json -> emails.<name>.
function renderEmail(templateName, vars, link) {
  const t = messages.emails[templateName];
  const title = fill(t.title, vars);
  const body = fill(t.body, vars);
  const footer = fill(t.footer, vars);
  const html = `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"></head>
<body style="margin:0;padding:24px;background:#fff0f5;font-family:Heebo,Arial,sans-serif;direction:rtl;text-align:right;color:#2d1b33">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;padding:32px;border:1px solid #f6d5e2">
    <div style="font-size:26px;font-weight:800;color:#8b5cf6;direction:ltr;text-align:center">LoveConnect <span style="color:#ff3d71">&#9829;</span></div>
    <h2 style="margin:24px 0 8px;font-size:20px">${title}</h2>
    <p style="font-size:16px;line-height:1.7;margin:0 0 24px">${body}</p>
    <p style="text-align:center;margin:0 0 24px">
      <a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 28px;border-radius:999px;background:linear-gradient(135deg,#ff5c8a,#8b5cf6);background-color:#ff5c8a;color:#ffffff;font-weight:700;text-decoration:none">${escapeHtml(t.button)}</a>
    </p>
    <p style="font-size:13px;color:#7a6680;margin:0">${footer}</p>
  </div>
</body></html>`;
  const text = `${title}\n\n${body}\n\n${t.button}: ${link}\n\n${footer}`;
  return { subject: t.subject, html, text };
}

// Returns { mode, previewUrl? }. Never throws.
async function sendMail({ to, subject, html, text, link }) {
  if (link) console.log(`[mail] link for ${to}: ${link}`);
  const mode = config.mail.mode;
  if (mode === 'console') {
    printToConsole({ to, subject, link });
    return { mode: 'console' };
  }
  try {
    const transporter = await getTransporter();
    const info = await transporter.sendMail({ from: config.mail.from, to, subject, html, text });
    const previewUrl = mode === 'ethereal' ? nodemailer.getTestMessageUrl(info) : null;
    console.log(`[mail:${mode}] sent to=${to} subject="${subject}"${previewUrl ? ` preview: ${previewUrl}` : ''}`);
    return { mode, previewUrl };
  } catch (err) {
    printToConsole({ to, subject, link }, `${mode} failed: ${err.message}`);
    return { mode: 'console', error: err.message };
  }
}

async function sendTemplate(templateName, to, vars, link) {
  const { subject, html, text } = renderEmail(templateName, vars, link);
  return sendMail({ to, subject, html, text, link });
}

module.exports = { sendMail, sendTemplate };
