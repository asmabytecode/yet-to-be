import { useQuery } from '@tanstack/react-query';
import type { IdeaDto } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { useIntent } from '../features/auth/intent';
import { useSession } from '../features/auth/use-session';
import { communityApi } from '../features/community/api';
import { COMMUNITY_KEY, useCommunityState } from '../features/community/hooks';
import { HelpSheet } from '../features/ideas/help-sheet';
import { IdeaView } from '../features/ideas/idea-view';
import { LoginSheet } from '../features/ideas/login-sheet';
import { ReportSheet } from '../features/ideas/report-sheet';
import { WantButton } from '../features/ideas/want-button';
import { Spinner } from '../shared/ui/card';
import { ActionBar, BackButton } from '../shared/ui/decor';
import { Icon } from '../shared/ui/icons';
import { btnLime, btnOutline } from '../shared/ui/zine';

function Actions({ idea, mine }: { idea: IdeaDto; mine: boolean }) {
  const { t } = useTranslation();
  const { data: user } = useSession();
  const [sheet, setSheet] = useState<'help' | 'report' | 'login' | null>(null);
  const close = () => {
    setSheet(null);
  };
  const { data: state } = useCommunityState();
  // Гість тиснув «Допомогти» — після входу одразу відкриваємо форму.
  const [loginFor, setLoginFor] = useState<'help' | 'report'>('help');
  useIntent({ kind: 'help', id: idea.id }, state !== undefined, () => {
    if (!mine) setSheet('help');
  });

  return (
    <>
      {mine ? null : (
        <button
          type="button"
          className="text-paper/50 mt-6 mb-4 font-mono text-[11px] uppercase underline"
          onClick={() => {
            setLoginFor('report');
            setSheet(user ? 'report' : 'login');
          }}
        >
          {t('report.open')}
        </button>
      )}
      <ActionBar>
        {mine ? (
          <Link to={`/my-idea/${idea.id}`} className={`${btnLime} gap-2`}>
            {t('ideas.manage')}
            <Icon name="arrow" />
          </Link>
        ) : (
          <>
            <WantButton
              ideaId={idea.id}
              className="aria-pressed:border-lime h-[50px] w-full text-sm!"
            />
            <button
              type="button"
              className={`${btnOutline} bg-ink gap-2`}
              onClick={() => {
                setLoginFor('help');
                setSheet(user ? 'help' : 'login');
              }}
            >
              <Icon name="hand" />
              {t('ideas.help')}
            </button>
          </>
        )}
      </ActionBar>
      {sheet === 'help' ? <HelpSheet idea={idea} onClose={close} /> : null}
      {sheet === 'report' ? <ReportSheet ideaId={idea.id} onClose={close} /> : null}
      {sheet === 'login' ? (
        <LoginSheet
          intent={loginFor === 'help' ? { kind: 'help', id: idea.id } : undefined}
          onClose={close}
        />
      ) : null}
    </>
  );
}

function Details({ idea }: { idea: IdeaDto }) {
  const { data: state } = useCommunityState();
  const mine = state?.ownIdeaIds.includes(idea.id) ?? false;
  return (
    <article className="mx-auto -mt-3 max-w-2xl md:mt-0">
      <IdeaView
        idea={idea}
        mine={mine}
        wanted={state?.interestedIdeaIds.includes(idea.id) ?? false}
        back={<BackButton fallback="/ideas" className="absolute top-3 left-3.5" />}
      />
      <Actions idea={idea} mine={mine} />
    </article>
  );
}

/** Екран 08 «Сторінка ідеї». */
export function IdeaPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: [COMMUNITY_KEY, 'idea', id],
    queryFn: () => communityApi.idea(id),
  });

  if (query.isPending) return <Spinner label={t('app.loading')} />;
  if (query.isError) {
    return (
      <>
        <h1 className="text-3xl">{t('ideas.notFound')}</h1>
        <Link to="/ideas" className="text-lime underline">
          {t('ideas.back')}
        </Link>
      </>
    );
  }
  return <Details idea={query.data} />;
}
