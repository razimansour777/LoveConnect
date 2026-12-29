// Hebrew texts shared by the whole client: form labels, common buttons and the network / generic errors.
// Server error and success texts come from /api/meta (data/messages.json).
export const COMMON_TEXTS = {
  networkError: 'שגיאת תקשורת, נסה שוב מאוחר יותר',
  genericError: 'אירעה שגיאה, נסה שוב מאוחר יותר',
  loading: 'טוען...',
  close: 'סגירה',
  select: 'בחירה...',
  saving: 'שומר...',
  sending: 'שולח...',
  loggingIn: 'מתחבר...',
  toLogin: 'להתחברות',
  backToLogin: 'חזרה להתחברות',
  viewProfile: 'צפייה בפרופיל',
  openChat: "💬 פתח צ'אט",
  toSearch: 'לחיפוש משתמשים',
  cityUnknown: 'עיר לא צוינה',
  photoAlt: 'תמונת הפרופיל של {name}',
}

// Form field labels used on several screens.
export const FIELD_LABELS = {
  fullName: 'שם מלא',
  username: 'שם משתמש',
  email: 'דוא"ל',
  password: 'סיסמה',
  confirmPassword: 'אימות סיסמה',
  gender: 'מין',
  age: 'גיל',
  city: 'עיר',
  bio: 'קצת עליי',
  interests: 'תחומי עניין',
  passwordHint: 'לפחות 8 תווים, כולל אות וספרה',
}

// 'שלום {name}' + { name: 'נועה' } -> 'שלום נועה'. Unknown placeholders are left as they are.
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m))
