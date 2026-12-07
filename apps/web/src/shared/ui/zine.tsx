import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Mascot } from './mascot';

/** Спільні класи й дрібні блоки стилю «зін». */
export const btnLime =
  'font-display bg-lime text-ink border-ink inline-flex h-12 items-center justify-center rounded-full border-2 px-6 text-sm font-black uppercase active:scale-97';
export const btnOutline =
  'font-display inline-flex h-12 items-center justify-center rounded-full border-2 border-current px-6 text-sm font-black uppercase active:scale-97';
export const sectionTitle =
  'before:bg-lime mt-7 mb-3 flex items-center gap-2 font-mono text-[11px] font-bold before:h-2.5 before:w-2.5';

export const chip = (on: boolean): string =>
  cn(
    'h-8 shrink-0 rounded-full border px-3 font-mono text-[11px] uppercase',
    on ? 'bg-lime border-lime text-ink font-bold' : 'border-current',
  );

export const segment = (on: boolean): string =>
  cn(
    'font-display flex h-12 items-center justify-center rounded-2xl border text-sm font-black uppercase',
    on
      ? 'border-lime bg-lime text-ink -rotate-1 shadow-[3px_3px_0_var(--color-pink)]'
      : 'border-paper/20 text-paper/70',
  );

/** Великий заголовок із рукописним тегом. */
export function PageTitle({ title, tag }: { title: string; tag: string }) {
  return (
    <div className="pb-2">
      <h1 className="text-[clamp(30px,10vw,48px)] break-words md:text-7xl">{title}</h1>
      <p className="font-hand text-pink -mt-1 ml-24 -rotate-6 text-4xl md:ml-40">{tag}</p>
    </div>
  );
}

export function Empty({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <Mascot body="lime" className="w-28" />
      <h2 className="text-2xl font-black">{title}</h2>
      <p className="text-paper/60 max-w-sm text-sm">{text}</p>
      {children}
    </div>
  );
}

export function Tape({ text, className }: { text: string; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'text-ink pointer-events-none overflow-hidden py-1.5 font-mono text-[10px] font-bold tracking-widest whitespace-nowrap uppercase',
        className,
      )}
    >
      {`${text} ✶ `.repeat(8)}
    </div>
  );
}
