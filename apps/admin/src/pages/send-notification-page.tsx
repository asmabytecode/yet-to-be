import { useMutation, useQuery } from '@tanstack/react-query';
import { type SendNotificationInput, sendNotificationSchema } from '@yet-to-be/shared';
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  FormError,
  SelectField,
  TextAreaField,
  useToast,
} from '@yet-to-be/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { communityApi, communityKeys } from '../api/community-api';
import { useStepUp } from '../app/step-up';
import { errorMessage } from '../shared-errors';

type Audience = 'all' | 'city' | 'user';

export function SendNotificationPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const stepUp = useStepUp();
  const cities = useQuery({
    queryKey: communityKeys.publicCities,
    queryFn: communityApi.publicCities,
  });
  const [audience, setAudience] = useState<Audience>('all');
  const [cityId, setCityId] = useState('');
  const [email, setEmail] = useState('');
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState<SendNotificationInput | null>(null);

  const send = useMutation({
    mutationFn: (input: SendNotificationInput) => stepUp(() => communityApi.notify(input)),
    onSuccess: ({ recipients }) => {
      setText('');
      setLink('');
      toast.success(t('notify.sent', { count: recipients }));
    },
    onError: (failure) => {
      if (failure instanceof Error && failure.message === 'Step-up cancelled') return;
      setError(errorMessage(failure));
    },
  });

  const check = (): void => {
    const target =
      audience === 'all'
        ? { type: audience }
        : audience === 'city'
          ? { type: audience, cityId: cityId || (cities.data?.[0]?.id ?? '') }
          : { type: audience, email: email.trim() };
    const parsed = sendNotificationSchema.safeParse({
      audience: target,
      text,
      link: link.trim() === '' ? null : link.trim(),
    });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(t(`notify.invalid.${field === 'text' || field === 'link' ? field : 'audience'}`));
      return;
    }
    setError(null);
    setReady(parsed.data);
  };

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold">{t('notify.title')}</h1>
      <Card>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            check();
          }}
        >
          <SelectField
            label={t('notify.audience')}
            value={audience}
            onChange={(event) => {
              setAudience(event.target.value as Audience);
            }}
          >
            <option value="all">{t('notify.audiences.all')}</option>
            <option value="city">{t('notify.audiences.city')}</option>
            <option value="user">{t('notify.audiences.user')}</option>
          </SelectField>
          {audience === 'city' ? (
            <SelectField
              label={t('notify.city')}
              value={cityId}
              onChange={(event) => {
                setCityId(event.target.value);
              }}
            >
              {(cities.data ?? []).map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </SelectField>
          ) : null}
          {audience === 'user' ? (
            <Field
              label={t('notify.email')}
              type="email"
              maxLength={254}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
          ) : null}
          <TextAreaField
            label={t('notify.text')}
            rows={4}
            maxLength={500}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <Field
            label={t('notify.link')}
            maxLength={200}
            placeholder="/events"
            value={link}
            onChange={(event) => {
              setLink(event.target.value);
            }}
          />
          <FormError message={error} />
          <Button type="submit" disabled={send.isPending}>
            {t('notify.send')}
          </Button>
        </form>
      </Card>
      <ConfirmDialog
        open={ready !== null}
        title={t('notify.confirmTitle')}
        description={ready?.text ?? ''}
        confirmLabel={t('notify.send')}
        cancelLabel={t('common.cancel')}
        pending={send.isPending}
        onCancel={() => {
          setReady(null);
        }}
        onConfirm={() => {
          if (ready) send.mutate(ready);
          setReady(null);
        }}
      />
    </div>
  );
}
