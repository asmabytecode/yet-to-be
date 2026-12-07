/** Події Yet to be живуть за київським часом, хоч би де був комп'ютер. */
export const KYIV = 'Europe/Kyiv';

const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: KYIV,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Значення полів «дата» і «час» за Києвом. */
export function kyivInputs(at: Date): { date: string; time: string } {
  const map = Object.fromEntries(parts.formatToParts(at).map((part) => [part.type, part.value]));
  return {
    date: `${map.year ?? ''}-${map.month ?? ''}-${map.day ?? ''}`,
    time: `${map.hour ?? ''}:${map.minute ?? ''}`,
  };
}

const asUtc = (date: string, time: string) => Date.parse(`${date}T${time}Z`);

/** «Дата й час за Києвом» → мить; Invalid Date, якщо поля порожні. */
export function fromKyiv(date: string, time: string): Date {
  const wanted = asUtc(date, time);
  if (Number.isNaN(wanted)) return new Date(Number.NaN);
  const offsetAt = (instant: number) => {
    const shown = kyivInputs(new Date(instant));
    return asUtc(shown.date, shown.time) - instant;
  };
  // Другий крок виправляє зсув біля переходу на літній чи зимовий час.
  return new Date(wanted - offsetAt(wanted - offsetAt(wanted)));
}
