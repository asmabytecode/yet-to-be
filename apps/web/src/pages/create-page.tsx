import { useMutation } from '@tanstack/react-query';
import type { CreateIdeaInput, IdeaDto } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../features/auth/use-session';
import { communityApi } from '../features/community/api';
import { useCities, useRefreshCommunity } from '../features/community/hooks';
import { clearDraft, loadDraft, saveDraft } from '../features/ideas/draft-store';
import { type Draft, IdeaForm } from '../features/ideas/idea-form';
import { IdeaView } from '../features/ideas/idea-view';
import { errorMessage } from '../shared/api/errors';
import { useToast } from '../shared/ui/toast';
import { ActionBar, TapeStrip } from '../shared/ui/decor';
import { btnLime, btnOutline } from '../shared/ui/zine';

/** Екрани 10 «Створити ідею» та 11 «Перегляд». Чернетка не губиться при переходах. */
export function CreatePage() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const refresh = useRefreshCommunity();
  const { data: user } = useSession();
  const cities = useCities().data ?? [];
  const userId = user?.id ?? '';
  const [draft, setDraft] = useState(() => loadDraft(userId));
  const change = (next: Draft) => {
    saveDraft(userId, next);
    setDraft(next);
  };
  const [preview, setPreview] = useState<CreateIdeaInput | null>(null);
  // Місто з профілю; без нього — Львів, а не перше за абеткою.
  const fallback = cities.find((city) => city.name === 'Львів') ?? cities[0];
  const defaultCityId = user?.cityId ?? fallback?.id ?? '';

  const publish = useMutation({
    mutationFn: communityApi.create,
    onSuccess: async (idea) => {
      clearDraft();
      toast.success(t('create.published'));
      await refresh();
      // За макетом — у стрічку, де новий флаєр перший; місто — те, де його опубліковано.
      void navigate(`/ideas?city=${encodeURIComponent(idea.city.id)}`, { replace: true });
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  if (preview) {
    const view: IdeaDto = {
      ...preview,
      id: 'preview',
      number: 0,
      city: cities.find((city) => city.id === preview.cityId) ?? { id: '', name: '' },
      authorName: user?.displayName ?? '',
      authorHandle: user?.handle ?? '',
      covered: [],
      cover: null,
      status: 'interest',
      interestCount: 0,
      eventSlug: null,
      createdAt: new Date().toISOString(),
    };
    return (
      <article className="mx-auto max-w-2xl">
        <TapeStrip text={t('create.previewTape')} className="bg-lime mb-4 -rotate-1" />
        <IdeaView idea={view} mine shareUrl={window.location.origin} />
        <div className="h-28" />
        <ActionBar>
          <button
            type="button"
            className={`${btnOutline} bg-ink`}
            onClick={() => {
              setPreview(null);
            }}
          >
            {t('create.edit')}
          </button>
          <button
            type="button"
            className={btnLime}
            disabled={publish.isPending}
            onClick={() => {
              publish.mutate(preview);
            }}
          >
            {t('create.publish')}
          </button>
        </ActionBar>
      </article>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="relative pb-4">
        <h1 className="max-w-[4.5em] text-[clamp(44px,15.5vw,60px)] leading-[0.9]">
          {t('create.title')}
        </h1>
        <p className="font-hand text-lime absolute top-[62px] left-[min(9rem,37vw)] -rotate-6 text-[clamp(28px,10vw,40px)] leading-none font-bold whitespace-nowrap">
          {t('create.tag')}
        </p>
      </div>
      <IdeaForm
        draft={draft}
        cities={cities}
        defaultCityId={defaultCityId}
        submitLabel={t('create.preview')}
        onChange={change}
        onSubmit={setPreview}
      />
    </div>
  );
}
