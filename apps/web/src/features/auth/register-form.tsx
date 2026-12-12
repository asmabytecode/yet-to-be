import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { registerSchema, type RegisterInput, safeReturnTo } from '@yet-to-be/shared';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { applyServerError } from '../../shared/api/errors';
import { ApiError } from '../../shared/api/http';
import { SESSION_KEY } from '../../shared/api/query-client';
import { Field, FormError } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { btnLime } from '../../shared/ui/zine';
import { useLviv } from '../community/hooks';
import { authApi } from './api';
import { Providers } from './providers';

export function RegisterForm() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [formError, setFormError] = useState<string | null>(null);
  const [codeEmail, setCodeEmail] = useState('');
  const [code, setCode] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', displayName: '' },
  });

  const cityId = useLviv()?.id;
  useEffect(() => {
    if (cityId !== undefined) setValue('cityId', cityId);
  }, [cityId, setValue]);

  const signUp = useMutation({
    mutationFn: (input: RegisterInput) => authApi.register(input),
    onSuccess: (user) => {
      client.setQueryData(SESSION_KEY, user);
      toast.success(t('auth.created'));
      void navigate(safeReturnTo(from), { replace: true });
    },
    onError: (error, input) => {
      if (error instanceof ApiError && error.code === 'EMAIL_CODE_SENT') {
        setCodeEmail(input.email);
        setCode('');
        setFormError(null);
        return;
      }
      if (error instanceof ApiError && error.code === 'EMAIL_CODE_INVALID') {
        setFormError(
          'Код неправильний або його строк дії минув. Введіть код із останнього листа або замовте новий.',
        );
        return;
      }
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
          if (codeEmail === values.email && codeEmail) {
            if (!/^\d{6}$/.test(code)) {
              setFormError('Введіть шестизначний код із листа.');
              return;
            }
            signUp.mutate({ ...values, emailCode: code });
          } else {
            signUp.mutate(values);
          }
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
      {codeEmail && (
        <div>
          <Field
            label={`Код із листа на ${codeEmail}`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
          <button
            type="button"
            disabled={signUp.isPending}
            onClick={() => {
              setFormError(null);
              void handleSubmit((values) => {
                signUp.mutate(values);
              })();
            }}
          >
            Надіслати код повторно
          </button>
        </div>
      )}
      <button type="submit" className={`${btnLime} w-full gap-2`} disabled={signUp.isPending}>
        {signUp.isPending ? t('auth.signingUp') : t('auth.signUp')}
        <Icon name="arrow" size={16} />
      </button>
      <Providers />
    </form>
  );
}
