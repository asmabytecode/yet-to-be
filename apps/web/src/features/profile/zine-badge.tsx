import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IDEA_STATUS_LABELS, RESOURCE_LABELS, type UserDto } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { errorMessage } from '../../shared/api/errors';
import { ago } from '../../shared/lib/ago';
import { KYIV } from '../../shared/lib/kyiv-time';
import { SESSION_KEY } from '../../shared/api/query-client';
import { Doodle, Section, StatPill } from '../../shared/ui/decor';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { communityApi } from '../community/api';
import { CityPicker } from '../community/city-picker';
import { COMMUNITY_KEY, useCities, useCommunityState } from '../community/hooks';
import { IdeaRow } from '../ideas/idea-row';
import { profileApi } from './api';

/** «29 лист., 19:00» за київським часом. */
const shortDate = (iso: string) =>
  new Intl.DateTimeFormat('uk-UA', {
    timeZone: KYIV,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));

/** Екран 15 «Профіль»: бейдж на шнурку, ініціативи, пропозиції допомоги, налаштування. */
export function ZineBadge({ user, children }: { user: UserDto; children?: React.ReactNode }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const cities = useCities().data ?? [];
  const { data: state } = useCommunityState();
  const ideas = useQuery({ queryKey: [COMMUNITY_KEY, 'my-ideas'], queryFn: communityApi.myIdeas });
  const offers = useQuery({ queryKey: [COMMUNITY_KEY, 'offers'], queryFn: communityApi.myOffers });
  const [picking, setPicking] = useState(false);
  const city = cities.find((item) => item.id === user.cityId);
  const saveCity = useMutation({
    mutationFn: (cityId: string | null) => profileApi.update({ cityId }),
    onSuccess: (dto) => {
      client.setQueryData(SESSION_KEY, dto);
      const name = cities.find((item) => item.id === dto.cityId)?.name ?? t('ideas.allCities');
      toast.success(t('ideas.cityToast', { city: name }));
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });
  const mine = ideas.data ?? [];
  const helps = offers.data ?? [];

  const row =
    'border-paper/20 flex w-full items-center gap-3 border-b py-3 text-left text-[15px] font-medium';
  const value = 'text-paper/50 ml-auto font-mono text-[10.5px] uppercase';

  return (
    <div className="mx-auto max-w-md">
      <div
        aria-hidden="true"
        className="border-ink mx-auto -mt-3 -mb-3.5 h-[70px] w-[46px] border-x-2 bg-[repeating-linear-gradient(0deg,var(--color-lime)_0_10px,var(--color-ink)_10px_12px)]"
      />
      <div className="bg-paper text-ink border-ink relative -rotate-[1.5deg] overflow-hidden rounded-[20px] border-2 text-center">
        <span className="bg-ink absolute top-2 left-1/2 h-2 w-11 -translate-x-1/2 rounded" />
        <div className="bg-flame border-ink border-b-2 px-4 pt-5 pb-2.5">
          <p className="font-display text-[34px] leading-none font-black uppercase">
            {t('badge.hello')}
          </p>
          <p className="font-mono text-[10px] font-bold uppercase">{t('badge.myName')}</p>
        </div>
        <div className="relative px-4 pt-4 pb-2">
          <Doodle kind="arrow" className="text-flame -top-1 right-5 w-[54px] -scale-x-100" />
          <p className="font-hand inline-block -rotate-[4deg] text-[68px] leading-none font-bold break-all">
            {user.displayName.split(' ')[0]}
          </p>
          {user.bio === null ? null : (
            <p className="font-hand mt-1.5 text-xl break-words">{user.bio}</p>
          )}
        </div>
        <div className="relative h-0">
          <Doodle kind="under" className="text-pink -top-3.5 left-1/2 w-[150px] -translate-x-1/2" />
        </div>
        <p className="flex justify-between gap-2 px-4 pt-3 pb-4 font-mono text-[10px] font-bold uppercase">
          <span className="truncate">@{user.handle}</span>
          <span>{city?.name ?? ''}</span>
          <span className="whitespace-nowrap">
            {t('badge.since', { year: new Date(user.createdAt).getFullYear() })}
          </span>
        </p>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <StatPill
          tone="lime"
          value={mine.length}
          label={t('badge.initiatives', { count: mine.length })}
        />
        <StatPill value={state?.interestedIdeaIds.length ?? 0} label={t('badge.interested')} />
        <StatPill value={helps.length} label={t('badge.helps')} />
      </div>

      <Section>{t('badge.myIdeas')}</Section>
      <ul className="space-y-2.5">
        {mine.map((idea) => (
          <li key={idea.id}>
            <IdeaRow
              idea={idea}
              to={`/my-idea/${idea.id}`}
              note={
                idea.hiddenReason === null
                  ? `${IDEA_STATUS_LABELS[idea.status]} · ${String(idea.interestCount)} ${t('ideas.interested')}`
                  : t('badge.hidden')
              }
              accent={
                idea.eventStartsAt !== null
                  ? {
                      text: t('badge.onAfisha', { when: shortDate(idea.eventStartsAt) }),
                      className: 'text-lime',
                    }
                  : idea.offerCount === 0
                    ? undefined
                    : {
                        text: [
                          t('badge.offers', { count: idea.offerCount }),
                          idea.newOfferCount === 0
                            ? null
                            : t('badge.newOffers', { count: idea.newOfferCount }),
                        ]
                          .filter(Boolean)
                          .join(' · '),
                        className: 'text-pink',
                      }
              }
            />
          </li>
        ))}
      </ul>
      <Link
        to="/create"
        className="border-paper/20 mt-2.5 flex h-[52px] items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed font-mono text-[10.5px] font-bold uppercase"
      >
        <Icon name="plus" size={14} />
        {t('badge.newIdea')}
      </Link>
      {helps.length === 0 ? null : (
        <>
          <Section>{t('badge.myHelps')}</Section>
          <ul className="space-y-2.5">
            {helps.map((help) => (
              <li key={help.id}>
                <Link
                  to={`/ideas/${help.ideaId}`}
                  className="border-paper/20 flex items-center gap-3 rounded-2xl border-[1.5px] p-2.5"
                >
                  <span className="bg-lime text-ink border-ink grid h-[46px] w-[46px] shrink-0 -rotate-[5deg] place-items-center rounded-[10px] border-2">
                    <Icon name="hand" size={20} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <b className="font-display text-sm leading-tight break-words uppercase">
                      {help.ideaTitle}
                    </b>
                    <span className="text-paper/50 font-mono text-[10px] uppercase">
                      {help.types.map((type) => RESOURCE_LABELS[type]).join(', ')} ·{' '}
                      {ago(help.createdAt)}
                    </span>
                  </span>
                  <span
                    className={`font-mono text-[10px] font-bold uppercase ${help.seen ? 'text-lime' : ''}`}
                  >
                    {help.seen ? t('badge.seen') : t('badge.sent')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <Section>{t('badge.settings')}</Section>
      <button
        type="button"
        className={row}
        onClick={() => {
          setPicking(true);
        }}
      >
        {t('ideas.city')}
        <span className={value}>
          {city?.name ?? t('badge.noCity')} <span aria-hidden="true">→</span>
        </span>
      </button>
      <Link to="/notifications" className={row}>
        {t('notifications.title')}
        <span aria-hidden="true" className={value}>
          →
        </span>
      </Link>
      <Link to="/settings" className={row}>
        {t('badge.account')}
        <span aria-hidden="true" className={value}>
          →
        </span>
      </Link>
      {children}
      {picking ? (
        <CityPicker
          cities={cities}
          selected={user.cityId ?? 'all'}
          onClose={() => {
            setPicking(false);
          }}
          onPick={(id) => {
            saveCity.mutate(id === 'all' ? null : id);
            setPicking(false);
          }}
        />
      ) : null}
    </div>
  );
}
