import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { communityApi } from '../features/community/api';
import { ExploreHeader, useExploreFilters } from '../features/community/explore-header';
import { COMMUNITY_KEY } from '../features/community/hooks';
import { useSession } from '../features/auth/use-session';
import { Flyer } from '../features/ideas/flyer';
import { LoginSheet } from '../features/ideas/login-sheet';
import { errorMessage } from '../shared/api/errors';
import { useDebounced } from '../shared/lib/use-debounced';
import { Button } from '../shared/ui/button';
import { Spinner } from '../shared/ui/card';
import { Icon } from '../shared/ui/icons';
import { Mascot } from '../shared/ui/mascot';
import { Empty } from '../shared/ui/zine';

/** Екран 06 «Огляд — Ідеї». */
export function IdeasPage() {
  const { t } = useTranslation();
  const filters = useExploreFilters();
  const { city, category, search } = filters;
  const q = useDebounced(search.trim());
  const { data: user } = useSession();
  const [askLogin, setAskLogin] = useState(false);

  const filter = { city: city === 'all' ? undefined : city, category, q };
  const query = useInfiniteQuery({
    queryKey: [COMMUNITY_KEY, 'ideas', filter],
    queryFn: ({ pageParam }) => communityApi.ideas({ ...filter, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: (previous) => previous,
  });
  const list = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <ExploreHeader tab="ideas" filters={filters} />
      {query.isPending ? <Spinner label={t('app.loading')} /> : null}
      {query.isError ? <p role="alert">{errorMessage(query.error)}</p> : null}
      {query.isSuccess && list.length === 0 ? (
        <Empty title={t('ideas.emptyTitle')} text={t('ideas.emptyText')} />
      ) : null}
      <ul className="grid gap-7 pt-2 md:grid-cols-2 lg:grid-cols-3">
        {list.map((idea, index) => (
          <li key={idea.id}>
            <Flyer idea={idea} index={index} />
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
      <section className="bg-lime text-ink border-ink relative !mt-12 -rotate-1 rounded-md border-2 px-[18px] pt-6 pb-5">
        <Mascot body="pink" className="absolute -top-9 -right-2 w-24 rotate-12" />
        <p className="font-hand mb-4 -rotate-3 text-5xl leading-[0.85] font-bold">
          {t('ideas.ctaTag')}
        </p>
        <h2 className="mb-2 text-[32px] leading-[0.9] font-black">{t('ideas.ctaTitle')}</h2>
        <p className="mb-3.5 text-[13.5px] leading-snug">{t('ideas.ctaText')}</p>
        <Link
          to="/create"
          onClick={(event) => {
            if (user !== null) return;
            event.preventDefault();
            setAskLogin(true);
          }}
          className="font-display bg-ink text-paper inline-flex h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-black uppercase"
        >
          <Icon name="plus" size={14} />
          {t('ideas.ctaButton')}
        </Link>
      </section>
      {askLogin ? (
        <LoginSheet
          returnTo="/create"
          onClose={() => {
            setAskLogin(false);
          }}
        />
      ) : null}
    </>
  );
}
