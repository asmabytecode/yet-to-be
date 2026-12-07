import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type CityDto, cityInputSchema } from '@yet-to-be/shared';
import { Button, Card, ConfirmDialog, Field, FormError, Spinner, useToast } from '@yet-to-be/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { communityApi, communityKeys } from '../api/community-api';
import { errorMessage } from '../shared-errors';

export function CitiesPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const query = useQuery({ queryKey: communityKeys.cities, queryFn: communityApi.cities });
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<CityDto | null>(null);
  const [removing, setRemoving] = useState<CityDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = (message: string): void => {
    setError(null);
    toast.success(message);
    void client.invalidateQueries({ queryKey: communityKeys.cities });
    void client.invalidateQueries({ queryKey: communityKeys.publicCities });
  };
  const onError = (failure: unknown): void => {
    setError(errorMessage(failure));
  };
  const save = useMutation({
    mutationFn: (city: { id: string | null; name: string }) =>
      city.id === null
        ? communityApi.createCity(city.name)
        : communityApi.renameCity(city.id, city.name),
    onSuccess: (_city, input) => {
      if (input.id === null) setName('');
      else setEditing(null);
      refresh(t('common.saved'));
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: string) => communityApi.removeCity(id),
    onSuccess: () => {
      refresh(t('common.deleted'));
    },
    onError,
    onSettled: () => {
      setRemoving(null);
    },
  });
  const submit = (id: string | null, value: string): void => {
    const parsed = cityInputSchema.safeParse({ name: value });
    if (parsed.success) save.mutate({ id, name: parsed.data.name });
    else setError(t('errors.VALIDATION_FAILED'));
  };

  if (query.isPending) return <Spinner label={t('app.loading')} />;
  if (query.isError) return <p role="alert">{errorMessage(query.error)}</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t('cities.title')}</h1>
      <Card>
        <form
          noValidate
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit(null, name);
          }}
        >
          <Field
            label={t('cities.newName')}
            maxLength={60}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <Button type="submit" disabled={save.isPending}>
            {t('cities.add')}
          </Button>
        </form>
      </Card>
      <FormError message={error} />
      <Card>
        <ul className="divide-y divide-slate-200">
          {query.data.map((city) => (
            <li key={city.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              {editing?.id === city.id ? (
                <form
                  noValidate
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submit(city.id, editing.name);
                  }}
                >
                  <Field
                    label={t('cities.name')}
                    maxLength={60}
                    value={editing.name}
                    onChange={(event) => {
                      setEditing({ id: city.id, name: event.target.value });
                    }}
                  />
                  <Button type="submit" disabled={save.isPending}>
                    {t('common.save')}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setEditing(null);
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                </form>
              ) : (
                <>
                  <span>{city.name}</span>
                  <span className="flex gap-2">
                    <Button
                      variant="secondary"
                      aria-label={t('cities.rename', { name: city.name })}
                      onClick={() => {
                        setEditing(city);
                      }}
                    >
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="danger"
                      aria-label={t('cities.remove', { name: city.name })}
                      onClick={() => {
                        setRemoving(city);
                      }}
                    >
                      {t('common.delete')}
                    </Button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <ConfirmDialog
        open={removing !== null}
        title={t('cities.deleteTitle')}
        description={t('cities.deleteText', { name: removing?.name ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        pending={remove.isPending}
        onCancel={() => {
          setRemoving(null);
        }}
        onConfirm={() => {
          if (removing) remove.mutate(removing.id);
        }}
      />
    </div>
  );
}
