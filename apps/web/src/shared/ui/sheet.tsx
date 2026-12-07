import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/cn';

/** Паперова шторка з рваним краєм (на комп'ютері — по центру). Затемнення й Escape закривають. */
export function Sheet({
  title,
  subtitle,
  art,
  titleClass = 'text-[30px]',
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Малюнок над заголовком; тоді шапка по центру. */
  art?: ReactNode;
  titleClass?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const swipeFrom = useRef<number | null>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => {
      opener?.focus();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <button
        type="button"
        aria-label={t('app.close')}
        className="bg-ink/75 no-press absolute inset-0"
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="sheet-in torn-top bg-paper text-ink no-scrollbar relative max-h-[90vh] w-full overflow-y-auto px-[18px] pt-[30px] pb-9 md:max-w-md"
        onTouchStart={(event) => {
          // Свайп униз закриває лише з самого верху і не заважає виділяти текст у полях.
          const field = (event.target as HTMLElement).closest('input, textarea, select');
          const top = event.currentTarget.scrollTop <= 0 && field === null;
          swipeFrom.current = top ? (event.touches[0]?.clientY ?? null) : null;
        }}
        onTouchEnd={(event) => {
          const end = event.changedTouches[0]?.clientY;
          const from = swipeFrom.current;
          swipeFrom.current = null;
          if (from !== null && end !== undefined && end - from > 80) onClose();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <div className={cn('mb-4', art !== undefined && 'flex flex-col items-center text-center')}>
          {art}
          <h2 id={titleId} className={cn('leading-[0.95] font-black', titleClass)}>
            {title}
          </h2>
          {subtitle === undefined ? null : (
            <p className="font-hand mt-1 text-xl leading-tight">{subtitle}</p>
          )}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
