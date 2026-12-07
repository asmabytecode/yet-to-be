import { useQuery } from '@tanstack/react-query';
import type { PublicEventSummary } from '@yet-to-be/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { errorMessage } from '../../shared/api/errors';
import { cn } from '../../shared/lib/cn';
import { Spinner } from '../../shared/ui/card';
import { btnLime, Empty } from '../../shared/ui/zine';
import { communityApi } from '../community/api';
import { COMMUNITY_KEY } from '../community/hooks';
import { eventsApi, MY_REGISTRATIONS_KEY } from './api';
import { stubParts } from './ticket';

const COLORS = [
  ['bg-lime', 'text-lime'],
  ['bg-pink', 'text-pink'],
  ['bg-flame', 'text-flame'],
  ['bg-paper', 'text-paper'],
] as const;
const TILT = ['-rotate-[1.2deg]', 'rotate-[0.9deg]', '-rotate-[0.6deg]', 'rotate-[1.1deg]'];

/** Браслети: мої записи плюс події з ідей, які цікавили (ще без «Я піду»). */
export function useBands(enabled = true) {
  const mine = useQuery({ queryKey: MY_REGISTRATIONS_KEY, queryFn: eventsApi.mine, enabled });
  const wanted = useQuery({
    enabled,
    queryKey: [COMMUNITY_KEY, 'interest-events'],
    queryFn: communityApi.interestEvents,
  });
  const going = mine.data?.items.map((item) => item.event) ?? [];
  const ids = new Set(going.map((event) => event.id));
  const items: { event: PublicEventSummary; going: boolean }[] = [
    ...going.map((event) => ({ event, going: true })),
    ...(wanted.data ?? [])
      .filter((event) => !ids.has(event.id))
      .map((event) => ({ event, going: false })),
  ].sort((a, b) => a.event.startsAt.localeCompare(b.event.startsAt));
  return {
    items,
    pending: mine.isPending || wanted.isPending,
    error: mine.error ?? wanted.error,
  };
}

export function NoBands() {
  const { t } = useTranslation();
  return (
    <Empty title={t('my.noBands')} text={t('my.noBandsText')}>
      <Link to="/events" className={btnLime}>
        {t('my.toAfisha')}
      </Link>
    </Empty>
  );
}

/** Екран 13 «Моє — Браслети». */
export function Wristbands() {
  const { t } = useTranslation();
  const { items, pending, error } = useBands();
  if (pending) return <Spinner label={t('app.loading')} />;
  if (error !== null) return <p role="alert">{errorMessage(error)}</p>;
  if (items.length === 0) return <NoBands />;
  return (
    <ul>
      {items.map(({ event, going }, index) => {
        const [background, text] = COLORS[index % COLORS.length] ?? COLORS[0];
        const date = stubParts(event.startsAt, event.timezone);
        const caption = [
          `${date.weekday} ${date.day} ${date.month}`,
          date.time,
          event.cityName,
          going ? null : t('my.confirm'),
        ].filter(Boolean);
        return (
          <li key={event.id}>
            <Link
              to={`/events/${event.slug}`}
              className={cn(
                'stripes text-ink border-ink flex h-[52px] items-center gap-2.5 overflow-hidden rounded-[6px] border-2 pr-3 pl-3.5',
                background,
                TILT.at(index % TILT.length),
              )}
            >
              <span
                className={cn(
                  'bg-ink rounded px-1.5 py-1 font-mono text-[9px] font-bold tracking-[0.12em]',
                  text,
                )}
              >
                {t(going ? 'my.member' : 'my.wanted')}
              </span>
              <b className="font-display min-w-0 flex-1 truncate text-[15px] uppercase">
                {event.title}
              </b>
              <span aria-hidden="true" className="flex gap-[5px]">
                {[0, 1, 2].map((hole) => (
                  <i key={hole} className="bg-ink h-[9px] w-[9px] rounded-full" />
                ))}
              </span>
            </Link>
            <p className="text-paper/50 mt-1.5 mb-4 ml-1 font-mono text-[10px] uppercase">
              {caption.join(' · ')}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
