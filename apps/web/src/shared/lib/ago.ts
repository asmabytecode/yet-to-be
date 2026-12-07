const RELATIVE = new Intl.RelativeTimeFormat('uk', { numeric: 'auto', style: 'short' });
const STEPS = [
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
] as const;

/** «щойно», «12 хв тому», «учора»; понад тиждень — звичайна дата. */
export function ago(iso: string, now = new Date()): string {
  const seconds = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'щойно';
  if (seconds >= 7 * 86_400) {
    return new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium' }).format(new Date(iso));
  }
  for (const [unit, size] of STEPS) {
    if (seconds >= size) return RELATIVE.format(-Math.floor(seconds / size), unit);
  }
  return 'щойно';
}
