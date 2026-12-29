// Hebrew texts of the admin area (requirements 23-27, 29). Error and success texts come from /api/meta
// (data/messages.json); filter labels and page sizes from data/admin.json (meta.admin).
export const ADMIN_NAV = [
  { to: '/admin', label: 'לוח בקרה', end: true },
  { to: '/admin/users', label: 'משתמשים', end: true },
  { to: '/admin/reports', label: 'דיווחים', end: false },
  { to: '/admin/logs', label: 'יומן פעולות', end: true },
]

export const ADMIN_TEXTS = {
  areaTag: 'ניהול',
  navLabel: 'ניווט אזור הניהול',
  logout: 'התנתקות',
  loggingOut: 'מתנתק...',
  openMenu: 'פתיחת תפריט',
  closeMenu: 'סגירת תפריט',
  noData: 'אין נתונים להצגה',
  deletedUser: 'משתמש נמחק / לא מזוהה',
  refresh: 'רענון',
  sql: 'SQL',
  cancel: 'ביטול',
  close: 'סגירה',
}

export const DASHBOARD_TEXTS = {
  title: 'לוח בקרה',
  hello: 'שלום {name}',
  totals: [
    { key: 'total_users', label: 'משתמשים רשומים', sub: 'מתוכם {admins} מנהל · {regular_users} משתמשים רגילים' },
    { key: 'online_users', label: 'מחוברים כעת', sub: 'משתמשים רגילים בלבד, עם חיבור פעיל כרגע' },
    { key: 'messages_today', label: 'הודעות היום' },
    { key: 'matches', label: 'התאמות' },
    { key: 'blocked_users', label: 'משתמשים חסומים' },
    { key: 'open_reports', label: 'דיווחים פתוחים', link: '/admin/reports' },
  ],
  onlineNoSql: 'נספר בזמן אמת, לא נשמר במסד הנתונים',
  rangeTitle: 'סינון לפי תאריכים',
  rangeIntro: 'כמה משתמשים נרשמו, כמה התאמות נוצרו וכמה הודעות נשלחו בטווח התאריכים (כולל שני הימים).',
  from: 'מתאריך',
  to: 'עד תאריך',
  apply: 'הצגה',
  clear: 'ניקוי',
  rangeItems: [
    { key: 'users', label: 'משתמשים חדשים' },
    { key: 'matches', label: 'התאמות חדשות' },
    { key: 'messages', label: 'הודעות שנשלחו' },
  ],
  rangeOf: 'בטווח {from} – {to}',
  open: 'ללא הגבלה',
}

export const USERS_TEXTS = {
  title: 'משתמשים רשומים',
  search: 'חיפוש לפי שם, שם משתמש או דוא"ל',
  status: 'סינון',
  shown: 'מוצגים {shown} מתוך {total} משתמשים',
  columns: ['#', 'שם', 'שם משתמש / דוא"ל', 'פרטים', 'סוג', 'מצב', 'הצטרף', 'כניסה אחרונה', 'פעולות'],
  active: 'פעיל',
  blocked: 'חסום',
  online: 'מחובר כעת',
  verified: 'אומת',
  notVerified: 'לא אומת',
  never: '—',
  block: 'חסום משתמש',
  unblock: 'בטל חסימה',
  delete: 'מחק',
  sqlNote: 'הרצת השאילתה ב-phpMyAdmin מחזירה בדיוק את {total} השורות שבטבלה. ללא חיפוש וסינון: SELECT COUNT(*) FROM Users;',
  blockTitle: 'חסימת {name}',
  blockBody: 'לחסום את {name} (@{username})? המשתמש ינותק מיד מהאתר ולא יוכל להתחבר עד לביטול החסימה.',
  blockConfirm: 'חסום משתמש',
  unblockTitle: 'ביטול חסימה של {name}',
  unblockBody: 'לבטל את החסימה של {name} (@{username})? המשתמש יוכל להתחבר שוב.',
  unblockConfirm: 'בטל חסימה',
  deleteTitle: 'מחיקת {name} לצמיתות',
  deleteBody:
    'הפעולה אינה הפיכה. יימחקו החשבון, הלייקים, ההתאמות, כל ההודעות בצ\'אטים שלו (גם של הצד השני), הדיווחים שהגיש והדיווחים עליו, תמונת הפרופיל ותמונות הצ\'אט. יומן הפעולות נשמר ללא שיוך למשתמש.',
  deleteType: 'להמשך, יש להקליד את שם המשתמש: {username}',
  deleteConfirm: 'מחק לצמיתות',
  working: 'מבצע...',
}

export const REPORTS_TEXTS = {
  title: 'דיווחים על משתמשים',
  pending: 'פתוחים',
  all: 'הכל',
  emptyPending: 'אין דיווחים פתוחים',
  empty: 'אין דיווחים להצגה',
  columns: ['#', 'תאריך', 'מדווח/ת', 'משתמש מדווח', 'סיבה', 'מצב', ''],
  details: 'פרטים',
  blockedTag: 'חסום',
  sqlNote: 'הרצת השאילתה ב-phpMyAdmin מחזירה את {total} הדיווחים שבטבלה.',
  // details page
  back: '→ חזרה לרשימת הדיווחים',
  reportTitle: 'דיווח #{id}',
  reporter: 'מדווח/ת',
  reported: 'משתמש מדווח',
  reason: 'סיבה',
  reasonDetails: 'פירוט',
  noDetails: 'ללא פירוט',
  createdAt: 'נשלח',
  status: 'מצב',
  resolvedAt: 'טופל בתאריך',
  adminNotes: 'הערת מנהל',
  otherReports: 'דיווחים על משתמש זה: {total} (מתוכם {open} פתוחים)',
  handleTitle: 'טיפול בדיווח',
  notesLabel: 'הערת מנהל',
  notesRequired: '(חובה לאישור או לדחייה)',
  notesPlaceholder: 'מה נבדק ומה הוחלט...',
  blockAlso: 'לחסום גם את {name} (המשתמש ינותק מיד)',
  alreadyBlocked: '{name} כבר חסום/ה',
  approve: 'אישור הדיווח (טופל)',
  reject: 'דחיית הדיווח',
  reviewing: 'סימון כבבדיקה',
  saving: 'שומר...',
  closed: 'הדיווח טופל ולא ניתן לשנות אותו.',
}

export const LOGS_TEXTS = {
  title: 'יומן פעולות',
  localIp: 'מקומי',
  user: 'משתמש',
  allUsers: 'כל המשתמשים',
  noUser: 'משתמש נמחק / לא מזוהה',
  from: 'מתאריך',
  to: 'עד תאריך',
  action: 'סוג פעולה',
  allActions: 'כל הפעולות',
  apply: 'סינון',
  clear: 'ניקוי',
  total: 'נמצאו {total} רשומות · עמוד {page} מתוך {pages}',
  columns: ['#', 'זמן', 'משתמש', 'פעולה', 'IP', 'פרטים'],
  details: 'הצגה',
  noDetails: '—',
  prev: '→ הקודם',
  next: 'הבא ←',
  sqlNote: 'הרצת השאילתה ב-phpMyAdmin מחזירה את כל {total} הרשומות של כל העמודים, באותו הסדר.',
}

// '{name} ...' -> filled from vars
export function fillText(text, vars) {
  return text.replace(/\{(\w+)\}/g, (m, key) => (key in vars && vars[key] != null ? String(vars[key]) : m))
}
