import { cn } from '../../shared/lib/cn';
import { hashSeed } from './cover';
import { initials } from './initials';

const COLORS = ['bg-pink', 'bg-lime', 'bg-flame', 'bg-paper'];

/** Кружечок з ініціалами; колір сталий для людини. */
export function Avatar({
  name,
  seed = name,
  large,
}: {
  name: string;
  seed?: string;
  large?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'font-display border-ink text-ink grid shrink-0 place-items-center rounded-full border-[1.5px] font-black',
        large ? 'h-[42px] w-[42px] text-sm' : 'h-[26px] w-[26px] text-[10px]',
        COLORS.at(hashSeed(seed) % COLORS.length),
      )}
    >
      {initials(name)}
    </span>
  );
}
