import { cn } from '../lib/cn';
import { Icon } from './icons';

/** Пункт вибору на паперовій шторці: квадратик із галочкою. */
export function Option({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        'border-ink flex min-h-[46px] w-full items-center gap-2.5 rounded-[10px] border-2 px-3 py-2 text-left text-[13.5px] font-semibold',
        on && 'bg-lime -rotate-1 shadow-[3px_3px_0_var(--color-ink)]',
      )}
      onClick={onClick}
    >
      <span
        aria-hidden="true"
        className={cn(
          'border-ink grid h-[18px] w-[18px] shrink-0 place-items-center rounded border-2',
          on && 'bg-ink text-lime',
        )}
      >
        {on ? <Icon name="check" size={12} /> : null}
      </span>
      {children}
    </button>
  );
}
