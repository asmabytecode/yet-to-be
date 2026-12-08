import { useMutation, useQuery } from '@tanstack/react-query';
import type { CreateIdeaInput, OwnIdeaDto } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { communityApi } from '../features/community/api';
import { COMMUNITY_KEY, useRefreshCommunity } from '../features/community/hooks';
import { type Draft, IdeaForm } from '../features/ideas/idea-form';
import { errorMessage } from '../shared/api/errors';
import { Spinner } from '../shared/ui/card';
import { useToast } from '../shared/ui/toast';
import { PageTitle } from '../shared/ui/zine';

function Editor({ idea }: { idea: OwnIdeaDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const refresh = useRefreshCommunity();
  const current = idea.cover?.md ?? idea.cover?.thumb ?? null;
  // undefined — фото не чіпали; null — прибрали (вибрано фон); рядок — прев'ю нового.
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  // Ідентифікатор фото в DTO немає, тож поле порожнє: надсилаємо його, лише якщо вибрано нове.
  const [draft, setDraft] = useState<Draft>({
    coverPalette: idea.coverPalette,
    coverAssetId: null,
    title: idea.title,
    category: idea.category,
    description: idea.description,
    resources: idea.resources,
    needs: idea.needs ?? '',
    goal: idea.goal === null ? '' : String(idea.goal),
    fundUrl: idea.fundUrl ?? '',
    fundGot: idea.fundGot === null ? '' : String(idea.fundGot),
    fundNeed: idea.fundNeed === null ? '' : String(idea.fundNeed),
  });
  const save = useMutation({
    mutationFn: ({ coverAssetId, ...input }: CreateIdeaInput) =>
      communityApi.update(
        idea.id,
        coverAssetId === null && photo !== null ? input : { ...input, coverAssetId },
      ),
    onSuccess: async () => {
      toast.success(t('create.saved'));
      await refresh();
      void navigate(`/my-idea/${idea.id}`);
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  return (
    <IdeaForm
      draft={draft}
      cityId={idea.city.id}
      photo={photo === undefined ? current : photo}
      onPhoto={setPhoto}
      submitLabel={t('create.save')}
      pending={save.isPending}
      onChange={setDraft}
      onSubmit={(input) => {
        save.mutate(input);
      }}
    />
  );
}

export function EditIdeaPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: [COMMUNITY_KEY, 'mine', id],
    queryFn: () => communityApi.myIdea(id),
  });
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageTitle title={t('create.editTitle')} tag={t('create.tag')} />
      {query.isPending ? <Spinner label={t('app.loading')} /> : null}
      {query.isError ? <p role="alert">{errorMessage(query.error)}</p> : null}
      {query.data ? <Editor idea={query.data} /> : null}
    </div>
  );
}
