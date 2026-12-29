// Hebrew texts of the app shell: the logo, the top navigation of regular users and the home page.
export const LOGO_TAGLINE = 'המקום שבו לבבות נפגשים'

export const NAV_LINKS = [
  { to: '/', label: 'בית', end: true },
  { to: '/search', label: 'חיפוש', end: true },
  { to: '/matches', label: 'התאמות', end: true, badge: 'likes' },
  { to: '/chat', label: "צ'אט", end: false, badge: 'chat' },
  { to: '/profile', label: 'הפרופיל שלי', end: true },
  { to: '/profile/preview', label: 'תצוגה מקדימה', end: true },
]

export const NAV_TEXTS = {
  likesBadge: '{n} לייקים חדשים',
  chatBadge: '{n} הודעות שלא נקראו',
  openMenu: 'פתיחת תפריט',
  closeMenu: 'סגירת תפריט',
  mainNav: 'ניווט ראשי',
  logout: 'התנתקות',
  loggingOut: 'מתנתק...',
}

export const HOME_TEXTS = {
  hello: 'שלום, {name}!',
  intro: 'טוב לראות אותך. אפשר לחפש פרופילים חדשים, לראות מי שלח לך לייק ולהמשיך לשוחח עם ההתאמות שלך.',
  incompleteTitle: 'הפרופיל שלך עדיין לא מלא',
  progress: 'מילאת {done} מתוך {total} פרטים. פרופיל מלא עוזר לאחרים להכיר אותך.',
  complete: 'להשלמת הפרופיל',
}
