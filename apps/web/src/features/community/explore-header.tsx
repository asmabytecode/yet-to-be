import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CATEGORY_LABELS, type Category } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useSearchParams } from 'react-router-dom';
import { DOTS } from './category-dot';
import { cn } from '../../shared/lib/cn';
import { Doodle } from '../../shared/ui/decor';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { chip, segment } from '../../shared/ui/zine';
import { useSession } from '../auth/use-session';
import { profileApi } from '../profile/api';
import { errorMessage } from '../../shared/api/errors';
import { SESSION_KEY } from '../../shared/api/query-client';
import { communityApi } from './api';
import { CityPicker } from './city-picker';
import { COMMUNITY_KEY, useCities, useCommunityState } from './hooks';

/** Фільтри огляду живуть в URL, тож «Назад» і перемикання вкладок їх не гублять. */
export function useExploreFilters() {
  const { data: user } = useSession();
  const [params, setParams] = useSearchParams();
  const set = (key: string, value: string) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === '') next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );
  };
  return {
    // За замовчуванням — місто з профілю; «all» означає всі міста.
    city: params.get('city') ?? user?.cityId ?? 'all',
    picked: params.get('city'),
    category: params.get('cat') ?? '',
    search: params.get('q') ?? '',
    set,
  };
}

/** Дата у верхівці задана власником проєкту, а не сьогоднішня. */
const HEADER_DATE = '14.11';

/** Спільна верхівка «Огляду»: місто, дзвіночок, вкладки з лічильниками, пошук, категорії. */
export function ExploreHeader({
  tab,
  filters,
}: {
  tab: 'ideas' | 'events';
  filters: ReturnType<typeof useExploreFilters>;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { city, picked, category, search, set } = filters;
  const cities = useCities().data ?? [];
  const { data: state } = useCommunityState();
  const [pickCity, setPickCity] = useState(false);
  const { data: user } = useSession();
  const client = useQueryClient();
  const saveCity = useMutation({
    mutationFn: (cityId: string | null) => profileApi.update({ cityId }),
    onSuccess: (dto) => {
      client.setQueryData(SESSION_KEY, dto);
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });
  const cityId = city === 'all' ? undefined : city;
  const counts = useQuery({
    queryKey: [COMMUNITY_KEY, 'counts', cityId ?? 'all'],
    queryFn: () => communityApi.counts(cityId),
  }).data;
  const query = picked === null ? '' : `?city=${encodeURIComponent(picked)}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        {/* Поки місто одне, вибирати нічого: показуємо лише назву. */}
        <button
          type="button"
          disabled={cities.length === 1}
          className="border-paper/50 flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-3 font-mono text-[11px] font-bold tracking-wider uppercase"
          onClick={() => {
            setPickCity(true);
          }}
        >
          <Icon name="pin" size={15} />
          {cities.length === 1
            ? cities[0]?.name
            : (cities.find((item) => item.id === city)?.name ?? t('ideas.allCities'))}
          {cities.length === 1 ? null : <Icon name="down" size={14} />}
        </button>
        <span className="text-paper/50 text-center font-mono text-[10px] uppercase">
          {HEADER_DATE}
          {counts ? ` · ${t('ideas.total', { count: counts.ideas + counts.events })}` : ''}
        </span>
        <Link
          to="/notifications"
          aria-label={t('notifications.title')}
          className="border-paper/50 relative grid h-10 w-10 shrink-0 place-items-center rounded-full border-[1.5px]"
        >
          <Icon name="bell" size={19} />
          {(state?.unreadNotifications ?? 0) > 0 ? (
            <span className="bg-pink ring-ink absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full ring-2" />
          ) : null}
        </Link>
      </div>
      <div className="relative max-w-md pt-3 pb-6">
        <Doodle kind="crown" className="text-lime -top-2 -left-1.5 w-12 -rotate-12" />
        <h1 className="text-[clamp(48px,17vw,66px)] leading-[0.9] md:text-8xl">
          {t('nav.explore')}
        </h1>
        <p className="font-hand text-pink absolute bottom-0 left-[min(7rem,28vw)] -rotate-6 text-[clamp(28px,10.7vw,42px)] leading-none font-bold whitespace-nowrap md:left-44 md:text-[42px]">
          {t('ideas.tagline')}
        </p>
      </div>
      <nav aria-label={t('explore.tabs')} className="grid max-w-md grid-cols-2 gap-2">
        {(
          [
            ['ideas', t('explore.ideas'), counts?.ideas],
            ['events', t('explore.afisha'), counts?.events],
          ] as const
        ).map(([key, label, count]) => (
          <NavLink
            key={key}
            to={`/${key}${query}`}
            end
            className={cn(segment(key === tab), 'gap-1.5')}
          >
            {label}
            <span aria-hidden="true" className="font-mono text-[11px]">
              {count}
            </span>
          </NavLink>
        ))}
      </nav>
      <label className="border-paper/20 text-paper/50 flex h-12 items-center gap-2.5 rounded-[14px] border-[1.5px] px-3.5">
        <Icon name="search" size={17} />
        <input
          type="search"
          aria-label={t('ideas.search')}
          placeholder={t(tab === 'ideas' ? 'ideas.searchPlaceholder' : 'events.searchPlaceholder')}
          value={search}
          maxLength={100}
          onChange={(event) => {
            set('q', event.target.value);
          }}
          className="text-paper min-w-0 flex-1 bg-transparent font-mono text-xs uppercase outline-none"
        />
      </label>
      <div
        role="group"
        aria-label={t('ideas.categoryFilter')}
        className="no-scrollbar -mx-4 flex gap-[7px] overflow-x-auto px-4 py-0.5 md:mx-0 md:flex-wrap md:px-0"
      >
        {Object.entries({ '': t('ideas.all'), ...CATEGORY_LABELS }).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={category === key}
            className={cn(chip(category === key), 'flex items-center gap-1.5 whitespace-nowrap')}
            onClick={() => {
              set('cat', key);
            }}
          >
            {key === '' ? null : (
              <span
                aria-hidden="true"
                className={cn('h-[7px] w-[7px] rounded-full', DOTS[key as Category])}
              />
            )}
            {label}
          </button>
        ))}
      </div>
      {pickCity ? (
        <CityPicker
          cities={cities}
          selected={city}
          onClose={() => {
            setPickCity(false);
          }}
          onPick={(id) => {
            set('city', id);
            setPickCity(false);
            if (user) saveCity.mutate(id === 'all' ? null : id);
            const name = cities.find((item) => item.id === id)?.name ?? t('ideas.allCities');
            toast.success(t('ideas.cityToast', { city: name }));
          }}
        />
      ) : null}
    </div>
  );
}
