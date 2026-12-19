const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Returns { year, month, day } for a Date in the given IANA timezone.
 */
const getDatePartsInTz = (date = new Date(), timeZone = 'Asia/Kolkata') => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const map = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = Number(part.value);
  }
  return { year: map.year, month: map.month, day: map.day };
};

/**
 * Formats a billing month key as "YYYY-MM".
 */
const getMonthKey = (year, month) => {
  return `${year}-${String(month).padStart(2, '0')}`;
};

/**
 * Parses a "YYYY-MM" string into { year, month }.
 */
const parseMonthKey = (monthKey) => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(monthKey || ''));
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) };
};

/**
 * Human-readable month label e.g. "December 2026".
 */
const formatMonthLabel = (monthKey) => {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return String(monthKey || '');
  return `${MONTH_NAMES[parsed.month - 1]} ${parsed.year}`;
};

const formatShortMonthLabel = (monthKey) => {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return String(monthKey || '');
  return `${SHORT_MONTH_NAMES[parsed.month - 1]} ${String(parsed.year).slice(-2)}`;
};

/**
 * Returns number of days in a month (1-indexed month).
 */
const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/**
 * Builds a UTC midnight Date clamped to the valid day of the month.
 */
const buildDueDate = (year, month, dueDay = 5) => {
  const maxDay = daysInMonth(year, month);
  const safeDay = Math.max(1, Math.min(Number(dueDay) || 5, maxDay));
  return new Date(Date.UTC(year, month - 1, safeDay, 0, 0, 0, 0));
};

/**
 * Whole calendar days between target date and reference date in timezone.
 * Positive = target is in the past (overdue by N days).
 * Zero = target is today (due today).
 * Negative = target is in the future (due in |N| days).
 */
const diffCalendarDays = (targetDate, referenceDate = new Date(), timeZone = 'Asia/Kolkata') => {
  const target = new Date(targetDate);
  const targetUtc = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  const refParts = getDatePartsInTz(referenceDate, timeZone);
  const refUtc = Date.UTC(refParts.year, refParts.month - 1, refParts.day);
  return Math.round((refUtc - targetUtc) / (24 * 60 * 60 * 1000));
};

const formatDisplayDate = (date, timeZone = 'Asia/Kolkata') => {
  if (!date) return 'N/A';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
};

const getPreviousMonthKey = (monthKey) => {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return null;
  if (parsed.month === 1) return getMonthKey(parsed.year - 1, 12);
  return getMonthKey(parsed.year, parsed.month - 1);
};

module.exports = {
  MONTH_NAMES,
  SHORT_MONTH_NAMES,
  getDatePartsInTz,
  getMonthKey,
  parseMonthKey,
  formatMonthLabel,
  formatShortMonthLabel,
  daysInMonth,
  buildDueDate,
  diffCalendarDays,
  formatDisplayDate,
  getPreviousMonthKey,
};
