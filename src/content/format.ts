const LENGTH_LABELS = ['', 'Very short', 'Short', 'Medium', 'Long', 'Very long'];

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
