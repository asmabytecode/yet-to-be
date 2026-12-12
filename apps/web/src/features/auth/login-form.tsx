import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loginSchema, safeReturnTo, type LoginInput } from '@yet-to-be/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { applyServerError } from '../../shared/api/errors';
import { SESSION_KEY } from '../../shared/api/query-client';
import { Field, FormError } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { btnLime } from '../../shared/ui/zine';
import { authApi } from './api';
import { Providers } from './providers';

export function LoginForm() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(() => {
    const code = params.get('error');
    if (code === 'google_link_required')
      return 'Увійдіть за паролем, потім відкрийте налаштування профілю й натисніть «Прив’язати Google».';
    if (code === 'oauth_failed') return t('auth.oauthFailed');
    if (code === 'account_blocked') return t('errors.ACCOUNT_BLOCKED');
    return null;
  });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const login = useMutation({
    mutationFn: (input: LoginInput) => authApi.login(input),
    onSuccess: (user) => {
      client.setQueryData(SESSION_KEY, user);
      toast.success(t('auth.welcome'));
      const from = (location.state as { from?: string } | null)?.from;
      void navigate(safeReturnTo(from), { replace: true });
    },
    onError: (error) => {
      setFormError(applyServerError(error, setError, ['email', 'password'], {}));
    },
  });

  return (
    <form
      noValidate
      className="zine-form space-y-4"
      onSubmit={(event) => {
        setFormError(null);
        void handleSubmit((values) => {
          login.mutate(values);
        })(event);
      }}
    >
      <FormError message={formError} />
      <Field
        label={`01 — ${t('auth.email')}`}
        type="email"
        autoComplete="username"
        placeholder="you@mail.com"
        error={errors.email}
        {...register('email')}
      />
      <Field
        label={`02 — ${t('auth.password')}`}
        type="password"
        autoComplete="current-password"
        placeholder={t('auth.passwordHint')}
        error={errors.password}
        {...register('password')}
      />
      <button type="submit" className={`${btnLime} w-full gap-2`} disabled={login.isPending}>
        {login.isPending ? t('auth.signingIn') : t('auth.signIn')}
        <Icon name="arrow" size={16} />
      </button>
      <Providers />
    </form>
  );
}
