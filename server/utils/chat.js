// Chat message text: cleaning, length check and text/emoji detection.
// Used by routes/chats.js and by seed.js, so seeded messages follow the same rules.
const chatConfig = require('../data/chat.json');

const segmenter = new Intl.Segmenter('he', { granularity: 'grapheme' });
const EMOJI_GRAPHEME = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
// Control characters except \n (line breaks are kept; \r\n is normalized first).
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f]/g;

// 'emoji' when the text is only emojis (and spaces), at most emoji_max of them. Otherwise 'text'.
function classifyText(text) {
  let count = 0;
  for (const { segment } of segmenter.segment(text)) {
    if (/^\s+$/u.test(segment)) continue;
    if (!EMOJI_GRAPHEME.test(segment)) return 'text';
    count++;
  }
  return count > 0 && count <= chatConfig.emoji_max ? 'emoji' : 'text';
}

// raw -> { text, type } or { code } (an error code from data/messages.json).
// The text is stored as typed (no HTML escaping): the client always renders it as plain text.
function prepareText(raw) {
  if (raw == null) return { code: 'EMPTY_MESSAGE' };
  if (typeof raw !== 'string') return { code: 'BAD_REQUEST' };
  const text = raw.replace(/\r\n?/g, '\n').replace(CONTROL, '').trim();
  if (!text) return { code: 'EMPTY_MESSAGE' };
  if ([...text].length > chatConfig.max_text_length) return { code: 'MESSAGE_TOO_LONG' };
  return { text, type: classifyText(text) };
}

module.exports = { prepareText, classifyText };
