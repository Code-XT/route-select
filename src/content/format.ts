const LENGTH_LABELS = ['', 'Very short', 'Short', 'Medium', 'Long', 'Very long'];
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function lengthLabel(length?: number | null, minutes?: number | null): string {
  if (minutes && minutes > 0) return `~${Math.round(minutes / 60)} h`;
  if (length && length >= 1 && length <= 5) return LENGTH_LABELS[length];
  return '';
}

export function ratingText(rating?: number | null): string {
  if (rating == null) return '—';
  return (rating / 10).toFixed(2);
}

export function yearOf(released?: string | null): string {
  if (!released) return '';
  return released.slice(0, 4);
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  return iso;
}

export function monthDay(month?: number | null, day?: number | null): string {
  if (!month || !day || month < 1 || month > 12) return '';
  return `${MONTHS[month - 1]} ${day}`;
}

/** "YYYY-MM-DD" -> "Dec 2"; other partial dates are returned as-is. */
export function formatDayMonth(iso?: string | null): string {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return monthDay(Number(m[2]), Number(m[3])) || iso;
}

/** "YYYY-MM-DD" -> "Dec 2, 2026" */
export function formatDayMonthYear(iso?: string | null): string {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${monthDay(Number(m[2]), Number(m[3]))}, ${m[1]}`;
}

const ROLE_LABELS: Record<string, string> = {
  main: 'Main',
  primary: 'Main',
  side: 'Side',
  appears: 'Appears',
};

export function roleLabel(role?: string | null): string {
  if (!role) return '';
  return ROLE_LABELS[role] ?? role;
}

/** A 10–100 vote on the 1–10 scale, keeping half points such as 7.5. */
export function voteText(vote: number): string {
  return String(Math.round(vote) / 10);
}
