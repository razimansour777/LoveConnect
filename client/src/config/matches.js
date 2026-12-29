// Hebrew texts of likes and matches (requirements 12-15): the like button, the match modal,
// the like toast and the matches page. "פתח צ'אט" and "צפייה בפרופיל" are in config/common.js.
export const LIKE_TEXTS = {
  sent: '✓ לייק נשלח',
  likeBack: '❤️ החזר לייק',
  like: '❤️ שלח לייק',
  likedMe: 'קיבלת לייק ממשתמש זה',
  toast: 'קיבלת לייק מ-{name} ❤️',
}

export const MATCH_MODAL_TEXTS = {
  title: "It's a Match! 🎉",
  body: "את/ה ו{name} אהבתם זה את זה. תוכל עכשיו לפתוח צ'אט",
  toMatches: 'לרשימת ההתאמות',
  keepSearching: 'להמשיך לחפש',
}

export const MATCHES_TEXTS = {
  title: 'התאמות',
  tabsLabel: 'התאמות ולייקים',
  myMatches: 'ההתאמות שלי',
  received: 'שלחו לך לייק ({n})',
  sqlNote: 'הרצת השאילתה ב-phpMyAdmin מחזירה בדיוק את {total} ההתאמות שמוצגות כאן, באותו הסדר.',
  noMatchesTitle: 'עדיין אין לך התאמות',
  noMatchesHint: 'התאמה נוצרת כששני משתמשים שולחים לייק זה לזה.',
  unavailable: 'משתמש לא זמין',
  matchedOn: 'התאמה מ-{date}',
  badge: '♥ התאמה',
  noReceivedTitle: 'אין לייקים שממתינים לך',
  noReceivedHint: 'כשמישהו ישלח לך לייק, הוא יופיע כאן ותוכל/י להחזיר לייק.',
}
