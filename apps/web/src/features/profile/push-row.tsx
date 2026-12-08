import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  disablePush,
  enablePush,
  isPushOn,
  needsInstall,
  pushConfig,
  pushSupported,
} from '../../shared/lib/push';
import { useToast } from '../../shared/ui/toast';
import { useSession } from '../auth/use-session';

/** Перемикач push-сповіщень. Не показується гостям і там, де push неможливий. */
export function PushRow({
  className,
  hintClassName,
}: {
  className: string;
  hintClassName: string;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const { data: user } = useSession();
  const [busy, setBusy] = useState(false);
  const possible = Boolean(user) && (pushSupported() || needsInstall());
  const config = useQuery({ queryKey: ['push', 'config'], queryFn: pushConfig, enabled: possible });
  const state = useQuery({
    queryKey: ['push', 'on', user?.id],
    queryFn: () => isPushOn(user?.id ?? ''),
    enabled: possible,
  });
  const publicKey = config.data?.publicKey;
  if (!user || !possible || !publicKey) return null;
  const on = state.data === true;

  const toggle = async () => {
    if (needsInstall()) {
      toast.error(t('push.install'));
      return;
    }
    setBusy(true);
    try {
      if (on) await disablePush();
      else if (!(await enablePush(user.id, publicKey))) toast.error(t('push.denied'));
    } catch {
      toast.error(t('push.failed'));
    }
    await client.invalidateQueries({ queryKey: ['push', 'on'] });
    setBusy(false);
  };

  return (
    <button
      type="button"
      className={className}
      aria-pressed={on}
      disabled={busy || state.isPending}
      onClick={() => {
        void toggle();
      }}
    >
      {t('push.label')}
      <span aria-hidden="true" className={hintClassName}>
        {on ? t('push.on') : t('push.off')}
      </span>
    </button>
  );
}
