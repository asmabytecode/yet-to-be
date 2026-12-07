/** Транслітерація за постановою КМУ №55 (спрощено: без особливих форм на початку слова). */
const LETTERS: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ie',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ю: 'iu',
  я: 'ia',
  ы: 'y',
  э: 'e',
  ё: 'e',
};

/** Основа нікнейма з імені: латиниця, цифри, крапки. Порожній результат → «user». */
export function handleBase(name: string): string {
  const latin = Array.from(name.toLowerCase(), (char) => LETTERS[char] ?? char).join('');
  const base = latin
    .replace(/[ьъ'’ʼ]/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+/, '')
    .slice(0, 22)
    .replace(/\.+$/, '');
  return base.length >= 3 ? base : 'user';
}
