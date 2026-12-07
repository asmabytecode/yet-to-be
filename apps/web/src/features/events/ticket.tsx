import {
  CATEGORY_LABELS,
  type Category,
  ENTRY_LABELS,
  type PublicEventSummary,
} from '@yet-to-be/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from '../../shared/lib/cn';
import { Barcode, Sticker } from '../../shared/ui/decor';
import { Icon } from '../../shared/ui/icons';
import { useCommunityState } from '../community/hooks';
import { GoButton } from './go-button';

/** Колір корінця за категорією (паперовий замінено на лайм, як у прототипі). */
const STUBS: Record<Category, string> = {
  music: 'bg-pink',
  art: 'bg-lime',
  cinema: 'bg-flame',
  perf: 'bg-pink',
  workshop: 'bg-lime',
  meet: 'bg-lime',
  fest: 'bg-flame',
  other: 'bg-lime',
};

/** Частини дати в поясі події для корінця квитка. */
export function stubParts(iso: string, timeZone: string) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('uk-UA', { timeZone, ...options }).format(new Date(iso));
  return {
    weekday: format({ weekday: 'short' }),
    day: format({ day: 'numeric' }),
    month: format({ month: 'short' }).replace('.', ''),
    time: format({ hour: '2-digit', minute: '2-digit' }),
  };
}

/** Умови входу людською мовою або null, якщо не вказані. */
export function entryText(event: Pick<PublicEventSummary, 'entry' | 'price'>): string | null {
  if (event.entry === null) return null;
  if (event.price === null) return ENTRY_LABELS[event.entry];
  const sum = `${String(event.price)} ₴`;
  if (event.entry === 'ticket') return sum;
  if (event.entry === 'donation') return `${ENTRY_LABELS.donation} від ${sum}`;
  return `${ENTRY_LABELS[event.entry]} · ${sum}`;
}

const META = 'text-ink/70 flex items-center gap-1.5 font-mono text-[10px] uppercase';

/** Квиток події: корінець із датою, вирізи, умови, штрихкод і «Я піду». */
export function Ticket({ event }: { event: PublicEventSummary }) {
  const { t } = useTranslation();
  const { data: state } = useCommunityState();
  const was = state?.interestedEventIds.includes(event.id) ?? false;
  const date = stubParts(event.startsAt, event.timezone);
  const place = [event.cityName, event.venueName, event.online ? t('events.online') : null]
    .filter(Boolean)
    .join(' · ');
  const entry = entryText(event);
  return (
    <article className="relative h-full">
      <div className="ticket-cut bg-paper text-ink grid h-full grid-cols-[84px_1fr] overflow-hidden rounded-[14px]">
        <div
          className={cn(
            'border-ink flex flex-col items-center justify-center gap-1 border-r-2 border-dashed px-1 py-3 font-mono text-[10px] font-bold tracking-widest uppercase',
            STUBS[event.category ?? 'other'],
          )}
        >
          <span>{date.weekday}</span>
          <b className="font-display text-[40px] leading-[0.85] font-black tracking-tighter">
            {date.day}
          </b>
          <span>{date.month}</span>
          <span className="mt-1.5">{date.time}</span>
        </div>
        <div className={cn('flex min-w-0 flex-col gap-1.5 px-3.5 pb-3.5', was ? 'pt-10' : 'pt-3')}>
          <p className={cn(META, 'justify-between')}>
            <span>
              {t('events.afisha')}
              {event.category === null ? '' : ` · ${CATEGORY_LABELS[event.category]}`}
            </span>
            {was || event.goingCount === 0 ? null : (
              <span>№{String(event.goingCount).padStart(4, '0')}</span>
            )}
          </p>
          <h2 className="text-[17px] leading-[0.95] font-black break-words">
            <Link to={`/events/${event.slug}`} className="after:absolute after:inset-0">
              {event.title}
            </Link>
          </h2>
          {place === '' ? null : (
            <p className={META}>
              <Icon name="pin" size={12} />
              <span className="truncate">{place}</span>
            </p>
          )}
          {entry === null ? null : (
            <p className={META}>
              <Icon name="ticket" size={12} />
              {entry}
            </p>
          )}
          <div className="mt-auto flex items-end justify-between gap-2 pt-1">
            <Barcode className="min-w-0 shrink" />
            <div className="relative z-10">
              <GoButton event={event} />
            </div>
          </div>
        </div>
      </div>
      {was ? (
        <Sticker className="bg-pink absolute top-1.5 right-2 rotate-3 px-2 py-1 text-base">
          {t('events.wasInterested')}
        </Sticker>
      ) : null}
    </article>
  );
}
