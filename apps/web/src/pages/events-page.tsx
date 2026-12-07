import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExploreHeader, useExploreFilters } from '../features/community/explore-header';
import { eventsApi, EVENTS_KEY } from '../features/events/api';
import { Ticket } from '../features/events/ticket';
import { matchesWhen, WHEN, type When } from '../features/events/when';
import { errorMessage } from '../shared/api/errors';
import { cn } from '../shared/lib/cn';
import { useDebounced } from '../shared/lib/use-debounced';
import { Button } from '../shared/ui/button';
import { Spinner } from '../shared/ui/card';
import { Icon } from '../shared/ui/icons';
import { chip, Empty } from '../shared/ui/zine';

/** Екран 07 «Огляд — Афіша». Пошук і «Коли» фільтрують на клієнті. */
export function EventsPage() {
  const { t } = useTranslation();
  const filters = useExploreFilters();
  const { city, category, search } = filters;
  const [when, setWhen] = useState<When>('all');
  const filter = {
    ...(city === 'all' ? {} : { city }),
    ...(category === '' ? {} : { category }),
  };
  const query = useInfiniteQuery({
    queryKey: [...EVENTS_KEY, filter],
    queryFn: ({ pageParam }) => eventsApi.list(pageParam, filter),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const needle = useDebounced(search.trim().toLowerCase());
  // shortcut: фільтр клієнтський, тож під час нього догружаємо всі сторінки;
  // коли подій стануть сотні — перенести пошук і дати на сервер.
  const filtering = needle !== '' || when !== 'all';
  const { hasNextPage, isFetching, isError, fetchNextPage } = query;
  useEffect(() => {
    if (filtering && hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [filtering, hasNextPage, isFetching, isError, fetchNextPage]);
  const items = (query.data?.pages.flatMap((page) => page.items) ?? []).filter(
    (event) =>
      matchesWhen(when, event.startsAt, new Date()) &&
      `${event.title} ${event.summary ?? ''}`.toLowerCase().includes(needle),
  );

  return (
    <>
      <ExploreHeader tab="events" filters={filters} />
      <div
        role="group"
        aria-label={t('events.whenFilter')}
        className="no-scrollbar -mx-4 !mt-2 flex gap-[7px] overflow-x-auto px-4 py-0.5 md:mx-0 md:flex-wrap md:px-0"
      >
        {(Object.keys(WHEN) as When[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={when === key}
            className={cn(
              chip(when === key),
              'flex items-center gap-1.5 whitespace-nowrap',
              when === key && 'bg-flame! border-flame!',
            )}
            onClick={() => {
              setWhen(key);
            }}
          >
            {key === 'all' ? <Icon name="calendar" size={13} /> : null}
            {WHEN[key]}
          </button>
        ))}
      </div>
      {query.isPending ? <Spinner label={t('app.loading')} /> : null}
      {query.isError ? <p role="alert">{errorMessage(query.error)}</p> : null}
      {query.isSuccess && items.length === 0 ? (
        <Empty title={t('ideas.emptyTitle')} text={t('events.empty')} />
      ) : null}
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((event) => (
          <li key={event.id}>
            <Ticket event={event} />
          </li>
        ))}
      </ul>
      {query.hasNextPage ? (
        <Button
          variant="secondary"
          disabled={query.isFetchingNextPage}
          onClick={() => {
            void query.fetchNextPage();
          }}
        >
          {t('events.loadMore')}
        </Button>
      ) : null}
    </>
  );
}
