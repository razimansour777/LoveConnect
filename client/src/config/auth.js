// Hebrew texts of the public account screens: login, register, forgot / reset password, email
// verification and the admin login. Field labels are in config/common.js (FIELD_LABELS).
export const LOGIN_TEXTS = {
  title: 'התחברות',
  remember: 'זכור אותי',
  forgot: 'שכחת סיסמה?',
  submit: 'התחברות',
  statusLink: 'מצב המערכת',
}

export const REGISTER_TEXTS = {
  title: 'הרשמה',
  forgot: 'שכחת סיסמה?',
  terms: 'אני מאשר/ת את תנאי השימוש ומדיניות הפרטיות',
  submit: 'הרשמה',
  busy: 'נרשם...',
}

// The /auth page around the two cards.
export const AUTH_PAGE_TEXTS = {
  featuresLabel: 'למה LoveConnect',
}

// The features strip under the auth cards. icon = a name in components/auth/FieldIcon.jsx.
// Every line must be true of the app: no paid tier, matches have no expiry, reports go to the admin.
export const AUTH_FEATURES = [
  { icon: 'profile', title: 'פרופילים מפורטים', text: 'גיל, עיר, תחומי עניין ותמונה, עוד לפני שמחליטים' },
  { icon: 'shield', title: 'בטוח ומאובטח', text: 'אפשר לדווח על כל משתמש, וכל דיווח מגיע למנהל המערכת לטיפול' },
  { icon: 'hearts', title: 'התאמה הדדית', text: "צ'אט נפתח רק אחרי לייק משני הצדדים, וההתאמה לא פגה" },
  { icon: 'gift', title: 'חינם לגמרי', text: 'אין מנוי ואין תכונות בתשלום, הכול פתוח לכולם' },
]

export const FORGOT_TEXTS = {
  title: 'שכחת סיסמה?',
  intro: 'נשלח לך קישור לאיפוס הסיסמה לכתובת הדוא"ל הרשומה.',
  submit: 'שליחת קישור',
}

export const RESET_TEXTS = {
  title: 'בחירת סיסמה חדשה',
  newPassword: 'סיסמה חדשה',
  newLink: 'לבקשת קישור חדש',
  submit: 'עדכון סיסמה',
}

export const VERIFY_TEXTS = {
  title: 'אימות כתובת הדוא"ל',
}

export const ADMIN_LOGIN_TEXTS = {
  tagline: 'כניסת מנהלים',
  title: 'התחברות לאזור הניהול',
  submit: 'כניסה',
  userLogin: 'לכניסת משתמשים',
}
