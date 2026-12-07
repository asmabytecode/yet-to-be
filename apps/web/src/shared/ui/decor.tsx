import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../lib/cn';
import { Icon } from './icons';

/** Дрібний декор стилю «зін» за прототипом. Лише класи: strict CSP не дозволяє style-атрибути. */

export function Sticker({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'font-hand border-ink text-ink ring-paper z-10 rounded-[10px] border-2 px-2.5 py-1.5 text-[19px] leading-none font-bold ring-[3px] shadow-[3px_4px_0_3px_rgb(0_0_0/0.35)]',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function TapeStrip({ text, className }: { text: string; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'text-ink pointer-events-none z-10 flex h-[26px] items-center overflow-hidden pl-1.5 font-mono text-[9px] font-bold tracking-[0.12em] whitespace-nowrap uppercase opacity-90 shadow-[0_2px_0_rgb(0_0_0/0.15)]',
        className,
      )}
    >
      {`${text} ✶ `.repeat(8)}
    </div>
  );
}

const DOODLES = {
  crown: { box: '0 0 68 40', d: 'M6 34 L10 8 L24 24 L34 4 L44 24 L58 8 L62 34 Z' },
  ring: {
    box: '0 0 120 60',
    d: 'M60 8 C 110 4, 118 44, 66 50 C 18 56, -2 30, 18 14 C 30 5, 52 4, 74 10',
  },
  arrow: { box: '0 0 68 56', d: 'M6 8 C 30 4, 52 18, 54 46 M42 36 L54 48 L62 32' },
  under: { box: '0 0 100 24', d: 'M4 10 C 30 2, 60 14, 96 6 M10 18 C 40 12, 64 20, 90 14' },
} as const;

export function Doodle({ kind, className }: { kind: keyof typeof DOODLES; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={DOODLES[kind].box}
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('pointer-events-none absolute overflow-visible', className)}
    >
      <path d={DOODLES[kind].d} />
    </svg>
  );
}

export function Barcode({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('barcode h-[22px] w-[110px]', className)} />;
}

/** Заголовок розділу: лаймовий квадрат і лінія. */
export function Section({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2
      {...(id === undefined ? {} : { id })}
      className="text-paper/70 before:bg-lime after:bg-paper/20 mt-7 mb-3 flex items-center gap-2 font-mono text-[11px] font-bold tracking-widest before:h-2.5 before:w-2.5 after:h-px after:flex-1"
    >
      {children}
    </h2>
  );
}

/** Пігулка з числом («118 людей йдуть»). */
export function StatPill({
  value,
  label,
  tone = 'plain',
  children,
}: {
  value: ReactNode;
  label: string;
  tone?: 'plain' | 'lime' | 'pink';
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'relative flex min-w-24 flex-col justify-center rounded-full border-[1.5px] px-4 py-2',
        tone === 'plain' && 'border-paper/50',
        tone === 'lime' && 'border-lime text-lime',
        tone === 'pink' && 'border-pink text-pink',
      )}
    >
      {children}
      <b className="font-display text-2xl leading-none font-black tracking-tight">{value}</b>
      <span className="font-mono text-[9px] uppercase">{label}</span>
    </div>
  );
}

/** Рамка з «ручками» поверх великої обкладинки. */
export function HeroFrame() {
  return (
    <div aria-hidden="true" className="border-ink pointer-events-none absolute inset-4 border">
      {['-top-1 -left-1', '-top-1 -right-1', '-bottom-1 -left-1', '-right-1 -bottom-1'].map(
        (corner) => (
          <i key={corner} className={cn('bg-paper border-ink absolute h-2 w-2 border', corner)} />
        ),
      )}
    </div>
  );
}

/** Кругла «Назад»: на попередній екран, а при прямому заході — на `fallback`. */
export function BackButton({ fallback, className }: { fallback: string; className?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { key } = location;
  // Екран може сам сказати, куди вести «Назад» (наприклад, після призначення події).
  const backTo = (location.state as { backTo?: string } | null)?.backTo;
  return (
    <button
      type="button"
      aria-label={t('app.back')}
      className={cn(
        'bg-ink text-paper border-paper/50 z-20 grid h-10 w-10 place-items-center rounded-full border-[1.5px]',
        className,
      )}
      onClick={() => {
        if (backTo !== undefined) void navigate(backTo);
        else if (key === 'default') void navigate(fallback);
        else void navigate(-1);
      }}
    >
      <Icon name="left" size={18} />
    </button>
  );
}

/** Закріплені внизу дії (на телефоні — замість меню). */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="from-ink via-ink fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t via-70% to-transparent px-4 pt-6 pb-8 md:sticky md:px-0 md:pb-4">
      <div className="mx-auto flex max-w-2xl items-center gap-2.5 *:min-w-0 *:flex-1 max-[379px]:*:px-2! max-[379px]:*:text-xs!">
        {children}
      </div>
    </div>
  );
}
