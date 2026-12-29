// Hebrew texts of the report screens (requirement 28, UC-006). Error and success texts come from
// /api/meta (data/messages.json), so the client shows exactly the server's wording.
export const REPORT_TEXTS = {
  button: 'דווח על משתמש',
  reported: '✓ דיווחת על משתמש זה',
  reportedTitle: 'הדיווח שלך בטיפול צוות האתר',
  title: 'דיווח על {name}',
  intro: 'הדיווח נשלח לצוות האתר בלבד. המשתמש לא יקבל הודעה על כך.',
  reasonLegend: 'סיבת הדיווח',
  details: 'פירוט',
  detailsOptional: '(לא חובה)',
  detailsRequired: '(חובה)',
  detailsPlaceholder: 'אפשר לתאר בקצרה מה קרה...',
  submit: 'שלח דיווח',
  sending: 'שולח...',
  cancel: 'ביטול',
  close: 'סגירה',
  successNote: 'צוות האתר יבדוק את הדיווח ויטפל בו.',
}
