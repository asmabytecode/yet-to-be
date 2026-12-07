import { kyivInputs } from '../../shared/lib/kyiv-time';

export const WHEN = {
  all: 'Будь-коли',
  today: 'Сьогодні',
  weekend: 'Ці вихідні',
  week: 'Тиждень',
  month: 'Цей місяць',
  next: 'Наступний місяць',
} as const;
export type When = keyof typeof WHEN;

const DAY = 24 * 60 * 60 * 1000;

/** Київський календарний день: північ UTC тієї самої дати, щоб рахувати дні без поясів. */
const day = (at: Date) => new Date(`${kyivInputs(at).date}T00:00Z`);
const months = (at: Date) => at.getUTCFullYear() * 12 + at.getUTCMonth();

/** Фільтр афіші за датою (за київським календарем). */
export function matchesWhen(when: When, iso: string, now: Date): boolean {
  if (when === 'all') return true;
  const date = day(new Date(iso));
  const today = day(now);
  if (when === 'month') return months(date) === months(today);
  if (when === 'next') return months(date) === months(today) + 1;
  const days = (date.getTime() - today.getTime()) / DAY;
  if (when === 'today') return days === 0;
  if (days < 0 || days > 7) return false;
  return when === 'week' || date.getUTCDay() === 0 || date.getUTCDay() === 6;
}
