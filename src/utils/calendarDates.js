/** Normalize legacy text dates while loading calendar rows into the UI. */
export function normalizeStoredCalendarDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  const months = {
    jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
    apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
    aug: 7, august: 7, sep: 8, september: 8, oct: 9, october: 9,
    nov: 10, november: 10, dec: 11, december: 11,
  };
  const lower = value.trim().toLowerCase();
  const names = Object.keys(months).join('|');
  const first = lower.match(new RegExp(`^(${names})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?$`));
  const last = lower.match(new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${names})(?:,?\\s+(\\d{4}))?$`));
  const match = first || last;
  if (!match) return value;

  const monthFirst = Boolean(first);
  const month = months[monthFirst ? match[1] : match[2]];
  const day = Number(monthFirst ? match[2] : match[1]);
  const year = Number(match[3] || new Date().getFullYear());
  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return value;
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
