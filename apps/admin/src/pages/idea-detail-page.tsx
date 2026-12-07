import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type AdminIdeaDetailDto,
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
  hideIdeaSchema,
  RESOURCE_LABELS,
  updateIdeaSchema,
} from '@yet-to-be/shared';
import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  Field,
  FormError,
  SelectField,
  Spinner,
  TextAreaField,
  useToast,
} from '@yet-to-be/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { communityApi, communityKeys } from '../api/community-api';
import { Can } from '../app/access';
import { useStepUp } from '../app/step-up';
import { errorMessage } from '../shared-errors';
import { formatDateTime } from '../shared/lists';
import { IdeaBadges } from './ideas-page';

export function IdeaDetailPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: communityKeys.idea(id),
    queryFn: () => communityApi.idea(id),
  });
  if (query.isPending) return <Spinner label={t('app.loading')} />;
  if (query.isError) {
    return (
      <Card>
        <p role="alert">{errorMessage(query.error)}</p>
      </Card>
    );
  }
  return <IdeaDetail idea={query.data} />;
}

function EditForm({ idea, onSaved }: { idea: AdminIdeaDetailDto; onSaved: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const cities = useQuery({
    queryKey: communityKeys.publicCities,
    queryFn: communityApi.publicCities,
  });
  const [form, setForm] = useState({
    title: idea.title,
    description: idea.description,
    category: idea.category,
    cityId: idea.city.id,
  });
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => communityApi.updateIdea(idea.id, form),
    onSuccess: () => {
      toast.success(t('common.saved'));
      onSaved();
    },
    onError: (failure) => {
      setError(errorMessage(failure));
    },
  });

  return (
    <Card>
      <form
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!updateIdeaSchema.safeParse(form).success) {
            setError(t('errors.VALIDATION_FAILED'));
            return;
          }
          setError(null);
          save.mutate();
        }}
      >
        <h2 className="text-lg font-semibold sm:col-span-2">{t('ideas.editTitle')}</h2>
        <div className="sm:col-span-2">
          <Field
            label={t('ideas.columns.title')}
            maxLength={80}
            value={form.title}
            onChange={(event) => {
              setForm({ ...form, title: event.target.value });
            }}
          />
        </div>
        <SelectField
          label={t('ideas.columns.category')}
          value={form.category}
          onChange={(event) => {
            setForm({ ...form, category: event.target.value as Category });
          }}
        >
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('ideas.city')}
          value={form.cityId}
          onChange={(event) => {
            setForm({ ...form, cityId: event.target.value });
          }}
        >
          {(cities.data ?? [idea.city]).map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}
            </option>
          ))}
        </SelectField>
        <div className="sm:col-span-2">
          <TextAreaField
            label={t('ideas.description')}
            rows={6}
            maxLength={5000}
            value={form.description}
            onChange={(event) => {
              setForm({ ...form, description: event.target.value });
            }}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <FormError message={error} />
          <Button type="submit" disabled={save.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function IdeaDetail({ idea }: { idea: AdminIdeaDetailDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const stepUp = useStepUp();
  const [dialog, setDialog] = useState<'hide' | 'delete' | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setDialog(null);
  };
  const refresh = (): void => {
    void client.invalidateQueries({ queryKey: communityKeys.idea(idea.id) });
    void client.invalidateQueries({ queryKey: ['ideas'] });
  };

  const act = useMutation({
    mutationFn: (run: { action: () => Promise<undefined>; done: string }) => run.action(),
    onSuccess: (_result, run) => {
      close();
      setReason('');
      toast.success(run.done);
      refresh();
    },
    onError: (failure) => {
      close();
      toast.error(errorMessage(failure));
    },
  });
  const remove = useMutation({
    mutationFn: () => stepUp(() => communityApi.removeIdea(idea.id)),
    onSuccess: () => {
      toast.success(t('common.deleted'));
      client.removeQueries({ queryKey: communityKeys.idea(idea.id) });
      void client.invalidateQueries({ queryKey: ['ideas'] });
      void navigate('/ideas', { replace: true });
    },
    onError: (failure) => {
      close();
      if (failure instanceof Error && failure.message === 'Step-up cancelled') return;
      toast.error(errorMessage(failure));
    },
  });

  return (
    <div className="space-y-4">
      <Link className="text-sm text-indigo-700 underline" to="/ideas">
        {t('common.back')}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{idea.title}</h1>
          <p className="text-sm text-slate-600">
            {idea.authorName} · {CATEGORY_LABELS[idea.category]} · {idea.city.name}
          </p>
          <IdeaBadges idea={idea} />
        </div>
        <Can permissions={['ideas:moderate']}>
          <div className="flex flex-wrap gap-2">
            {idea.hiddenReason === null ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setError(null);
                  setDialog('hide');
                }}
              >
                {t('ideas.hide')}
              </Button>
            ) : (
              <Button
                variant="secondary"
                disabled={act.isPending}
                onClick={() => {
                  act.mutate({
                    action: () => communityApi.unhide(idea.id),
                    done: t('ideas.unhidden'),
                  });
                }}
              >
                {t('ideas.unhide')}
              </Button>
            )}
            <Button
              variant="danger"
              onClick={() => {
                setDialog('delete');
              }}
            >
              {t('common.delete')}
            </Button>
          </div>
        </Can>
      </div>
      {idea.hiddenReason === null ? null : (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          {t('ideas.hiddenReason', { reason: idea.hiddenReason })}
        </p>
      )}
      <Card>
        <p className="text-sm whitespace-pre-line text-slate-700">{idea.description}</p>
        {idea.resources.length === 0 ? null : (
          <p className="mt-3 text-sm text-slate-600">
            {t('ideas.needs')}:{' '}
            {idea.resources.map((resource) => RESOURCE_LABELS[resource]).join(', ')}
          </p>
        )}
        {idea.needs === null ? null : <p className="mt-1 text-sm text-slate-600">{idea.needs}</p>}
        {idea.fundUrl === null ? null : (
          <p className="mt-1 text-sm break-all text-slate-600">{idea.fundUrl}</p>
        )}
      </Card>

      {idea.reports.length === 0 ? null : (
        <Card>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{t('ideas.reports')}</h2>
            <Can permissions={['ideas:moderate']}>
              <Button
                variant="secondary"
                disabled={act.isPending}
                onClick={() => {
                  act.mutate({
                    action: () => communityApi.dismissReports(idea.id),
                    done: t('ideas.dismissed'),
                  });
                }}
              >
                {t('ideas.dismiss')}
              </Button>
            </Can>
          </div>
          <ul className="divide-y divide-slate-200">
            {idea.reports.map((report) => (
              <li key={report.id} className="py-2 text-sm">
                <p className="whitespace-pre-line text-slate-900">{report.reason}</p>
                <p className="text-xs text-slate-500">{formatDateTime(report.createdAt)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Can permissions={['ideas:moderate']}>
        <EditForm idea={idea} onSaved={refresh} />
      </Can>

      <Dialog
        open={dialog === 'hide'}
        title={t('ideas.hide')}
        onClose={close}
        actions={
          <>
            <Button variant="secondary" onClick={close}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              disabled={act.isPending}
              onClick={() => {
                const parsed = hideIdeaSchema.safeParse({ reason });
                if (!parsed.success) {
                  setError(t('ideas.reason'));
                  return;
                }
                act.mutate({
                  action: () => communityApi.hide(idea.id, parsed.data.reason),
                  done: t('ideas.hidden'),
                });
              }}
            >
              {t('ideas.hide')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">{t('ideas.hideText')}</p>
        <TextAreaField
          label={t('ideas.reason')}
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
          }}
        />
        <FormError message={error} />
      </Dialog>
      <ConfirmDialog
        open={dialog === 'delete'}
        title={t('ideas.deleteTitle')}
        description={t('ideas.deleteText')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        typeToConfirm={idea.title}
        pending={remove.isPending}
        onCancel={close}
        onConfirm={() => {
          remove.mutate();
        }}
      />
    </div>
  );
}
