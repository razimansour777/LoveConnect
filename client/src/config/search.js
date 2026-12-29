// Hebrew texts of the search screen (requirements 10-11): filters, results, cards, paging and the SQL panel.
// Sort labels and page sizes come from /api/meta (data/search.json).
export const SEARCH_TEXTS = {
  title: 'חיפוש',
  filterTitle: 'סינון',
  closeFilters: 'סגירת הסינון',
  openFilters: 'סינון ({active})',
  found: 'נמצאו',
  users: 'משתמשים',
  pageOf: ' · עמוד {page} מתוך {pages}',
  sort: 'מיון:',
  clearFilters: 'ניקוי הסינון',
  emptyTitle: 'לא נמצאו משתמשים שמתאימים לסינון',
  emptyHint: 'אפשר להרחיב את טווח הגילים, לבחור ערים נוספות או לנקות את הסינון.',
}

export const FILTER_TEXTS = {
  ageFrom: 'מגיל',
  ageTo: 'עד גיל',
  allGenders: 'הכל',
  showLess: 'הצג פחות',
  showMore: 'הצג עוד ({n})',
  interestsHintBefore: 'מוצגים משתמשים עם',
  interestsHintStrong: 'לפחות אחד',
  interestsHintAfter: 'מתחומי העניין שנבחרו',
  submit: 'חיפוש',
  reset: 'ניקוי',
}

export const SEARCH_CARD_TEXTS = {
  partial: 'פרופיל חלקי',
}

export const PAGINATION_TEXTS = {
  label: 'עמודי תוצאות',
  prev: '→ הקודם',
  next: 'הבא ←',
}

export const SQL_PANEL_TEXTS = {
  title: 'השאילתה המקבילה (SQL)',
  defaultNote: 'הרצת השאילתה ב-phpMyAdmin מחזירה בדיוק את {total} המשתמשים שמוצגים בכל העמודים, באותו הסדר.',
  copied: 'הועתק ✓',
  copy: 'העתקה',
}
