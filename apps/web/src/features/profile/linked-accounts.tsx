import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UserDto } from '@yet-to-be/shared';
import { useState } from 'react';
import { request } from '../../shared/api/http';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { SESSION_KEY } from '../../shared/api/query-client';
import { Button } from '../../shared/ui/button';
import { useToast } from '../../shared/ui/toast';
import { profileApi } from './api';

export function LinkedAccounts({ user }: { user: UserDto }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const toast = useToast();
  const linked = user.providers.includes('google');
  const onlyMethod = user.providers.length === 1;
  const [password, setPassword] = useState('');
  const link = useMutation({
    mutationFn: () =>
      request<{ url: string }>('/auth/google/link', { method: 'POST', body: { password } }),
    onSuccess: ({ url }) => {
      window.location.assign(url);
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
    onSettled: () => {
      setPassword('');
    },
  });

  const unlink = useMutation({
    mutationFn: profileApi.unlinkGoogle,
    onSuccess: async () => {
      toast.success(t('profile.unlinked'));
      await client.invalidateQueries({ queryKey: SESSION_KEY });
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  return (
    <div className="space-y-3">
      <p className="text-sm">{linked ? t('profile.googleLinked') : t('profile.googleNotLinked')}</p>
      {linked ? (
        <>
          {onlyMethod ? (
            <p className="text-sm text-slate-600">{t('profile.unlinkNeedsPassword')}</p>
          ) : null}
          <Button
            variant="secondary"
            disabled={onlyMethod || unlink.isPending}
            onClick={() => {
              unlink.mutate();
            }}
          >
            {t('profile.unlinkGoogle')}
          </Button>
        </>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            link.mutate();
          }}
        >
          <label className="block">
            Підтвердьте пароль для прив’язування Google
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
          </label>
          <Button type="submit" disabled={link.isPending}>
            {t('profile.linkGoogle')}
          </Button>
        </form>
      )}
    </div>
  );
}
