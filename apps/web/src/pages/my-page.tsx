import { useQuery } from '@tanstack/react-query';
import { CATEGORY_LABELS, IDEA_STATUS_LABELS } from '@yet-to-be/shared';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { communityApi } from '../features/community/api';
import { COMMUNITY_KEY } from '../features/community/hooks';
import { useSession } from '../features/auth/use-session';
import { NoBands, useBands, Wristbands } from '../features/events/wristbands';
import { IdeaRow } from '../features/ideas/idea-row';
import { errorMessage } from '../shared/api/errors';
import { cn } from '../shared/lib/cn';
import { Spinner } from '../shared/ui/card';
import { btnLime, Empty, segment } from '../shared/ui/zine';

const useInterests = (enabled = true) =>
  useQuery({ queryKey: [COMMUNITY_KEY, 'interests'], queryFn: communityApi.interests, enabled });

function NoInterests() {
  const { t } = useTranslation();
  return (
    <Empty title={t('my.noIdeas')} text={t('my.noIdeasText')}>
      <Link to="/ideas" className={btnLime}>
        {t('my.toExplore')}
      </Link>
    </Empty>
  );
}

function Interests() {
  const { t } = useTranslation();
  const query = useInterests();
  if (query.isPending) return <Spinner label={t('app.loading')} />;
  if (query.isError) return <p role="alert">{errorMessage(query.error)}</p>;
  if (query.data.length === 0) return <NoInterests />;
  return (
    <ul className="space-y-2.5">
      {query.data.map((idea) => (
        <li key={idea.id}>
          <IdeaRow
            idea={idea}
            to={`/ideas/${idea.id}`}
            note={`${CATEGORY_LABELS[idea.category]} · ${idea.city.name}`}
            accent={{
              text: `${IDEA_STATUS_LABELS[idea.status]} · ${String(idea.interestCount)} ${t('ideas.interested')}`,
              className: 'text-lime',
            }}
          />
        </li>
      ))}
    </ul>
  );
}

/** Екрани 12 «Моє — Цікавить» і 13 «Моє — Браслети». */
export function MyPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const bands = params.get('tab') === 'events';
  const { data: user } = useSession();
  const guest = user === null;
  const signedIn = Boolean(user);
  const interests = useInterests(signedIn).data?.length;
  const { items, pending } = useBands(signedIn);
  const empty = bands ? <NoBands /> : <NoInterests />;
  const list = bands ? <Wristbands /> : <Interests />;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="relative pb-3">
        <h1 className="text-[clamp(48px,17vw,66px)] leading-[0.9]">{t('nav.my')}</h1>
        <p className="font-hand text-lime absolute top-4 left-[min(9rem,37vw)] -rotate-6 text-[clamp(28px,10vw,43px)] leading-none font-bold whitespace-nowrap">
          {t('my.tag')}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          { key: 'ideas', label: t('my.interested'), on: !bands, count: guest ? 0 : interests },
          {
            key: 'events',
            label: t('my.bands'),
            on: bands,
            count: guest ? 0 : pending ? undefined : items.length,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={tab.on}
            className={cn(segment(tab.on), 'gap-1.5')}
            onClick={() => {
              setParams({ tab: tab.key }, { replace: true });
            }}
          >
            {tab.label}
            <span aria-hidden="true" className="font-mono text-[11px]">
              {tab.count}
            </span>
          </button>
        ))}
      </div>
      {guest ? empty : signedIn ? list : null}
    </div>
  );
}
