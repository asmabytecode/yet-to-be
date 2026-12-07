import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { registerSchema, type RegisterInput, safeReturnTo } from '@yet-to-be/shared';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { applyServerError } from '../../shared/api/errors';
import { SESSION_KEY } from '../../shared/api/query-client';
import { Field, FormError, SelectField } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { btnLime } from '../../shared/ui/zine';
import { useCities } from '../community/hooks';
import { authApi } from './api';
import { Providers } from './providers';

export function RegisterForm() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [formError, setFormError] = useState<string | null>(null);
  const cities = useCities().data ?? [];

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', displayName: '' },
  });

  // За макетом місто за замовчуванням — Львів; список приходить пізніше за форму.
  const defaultCity = (cities.find((city) => city.name === 'Львів') ?? cities[0])?.id;
  useEffect(() => {
    if (defaultCity !== undefined && !getValues('cityId')) setValue('cityId', defaultCity);
  }, [defaultCity, getValues, setValue]);

  const cityField = register('cityId', {
    setValueAs: (value: string | undefined) => (value === '' ? undefined : value),
  });

  const signUp = useMutation({
    mutationFn: (input: RegisterInput) => authApi.register(input),
    onSuccess: (user) => {
      client.setQueryData(SESSION_KEY, user);
      toast.success(t('auth.created'));
      void navigate(safeReturnTo(from), { replace: true });
    },
    onError: (error) => {
      setFormError(
        applyServerError(error, setError, ['email', 'password', 'displayName'], {
          AUTH_EMAIL_TAKEN: 'email',
          AUTH_WEAK_PASSWORD: 'password',
        }),
      );
    },
  });

  return (
    <form
      noValidate
      className="zine-form space-y-4"
      onSubmit={(event) => {
        setFormError(null);
        void handleSubmit((values) => {
          signUp.mutate(values);
        })(event);
      }}
    >
      <FormError message={formError} />
      <Field
        label={`01 — ${t('auth.displayName')}`}
        placeholder="Соломія"
        autoComplete="nickname"
        error={errors.displayName}
        {...register('displayName')}
      />
      <Field
        label={`02 — ${t('auth.email')}`}
        placeholder="you@mail.com"
        type="email"
        autoComplete="email"
        error={errors.email}
        {...register('email')}
      />
      <Field
        label={`03 — ${t('auth.password')}`}
        placeholder={t('auth.passwordHint')}
        type="password"
        autoComplete="new-password"
        error={errors.password}
        {...register('password')}
      />
      <SelectField label={`04 — ${t('auth.city')}`} error={errors.cityId} {...cityField}>
        {cities.map((city) => (
          <option key={city.id} value={city.id}>
            {city.name}
          </option>
        ))}
      </SelectField>
      <button type="submit" className={`${btnLime} w-full gap-2`} disabled={signUp.isPending}>
        {signUp.isPending ? t('auth.signingUp') : t('auth.signUp')}
        <Icon name="arrow" size={16} />
      </button>
      <Providers />
    </form>
  );
}
