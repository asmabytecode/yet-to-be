import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PublicEventDto } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { useIntent } from '../auth/intent';
import { useSession } from '../auth/use-session';
import { COMMUNITY_KEY } from '../community/hooks';
import { LoginSheet } from '../ideas/login-sheet';
import { EVENTS_KEY, eventKey, eventsApi, MY_REGISTRATIONS_KEY } from './api';

const BIG =
  'font-display flex h-[50px] w-full items-center justify-center gap-2 rounded-full border-2 px-4 text-center text-sm font-black uppercase active:scale-97';
const NOTE = 'text-center font-mono text-xs font-bold uppercase';

/** Чи записаний поточний користувач на цю подію. */
export function useRegistered(eventId: string) {
  const { data: user } = useSession();
  const mine = useQuery({
    queryKey: MY_REGISTRATIONS_KEY,
    queryFn: eventsApi.mine,
    enabled: user !== null && user !== undefined,
  });
  return {
    signedIn: user !== null && user !== undefined,
    loading: user !== null && user !== undefined && mine.isPending,
    registered: mine.data?.items.some((item) => item.event.id === eventId) ?? false,
  };
}

/** Головна дія на сторінці події: записатися, зняти браслет або пояснити, чому не можна. */
export function RegistrationPanel({ event }: { event: PublicEventDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [askLogin, setAskLogin] = useState(false);
  const client = useQueryClient();
  const { signedIn, loading, registered } = useRegistered(event.id);

  const refresh = async (): Promise<void> => {
    await Promise.all(
      [MY_REGISTRATIONS_KEY, eventKey(event.slug), EVENTS_KEY, [COMMUNITY_KEY]].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
  };
  const register = useMutation({
    mutationFn: () => eventsApi.register(event.id),
    onSuccess: async () => {
      toast.success(t('events.registeredToast'));
      await refresh();
    },
    onError: async (error) => {
      toast.error(errorMessage(error));
      await refresh();
    },
  });
  const cancel = useMutation({
    mutationFn: () => eventsApi.cancel(event.id),
    onSuccess: async () => {
      toast.success(t('events.cancelledToast'));
      await refresh();
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  useIntent({ kind: 'go', id: event.id }, signedIn && !loading, () => {
    if (!registered && event.registrationOpen) register.mutate();
  });

  if (event.status === 'cancelled') return <p className={NOTE}>{t('events.cancelled')}</p>;
  if (!signedIn) {
    return (
      <>
        <button
          type="button"
          className={`${BIG} bg-lime text-ink border-ink`}
          onClick={() => {
            setAskLogin(true);
          }}
        >
          {t('events.loginToRegister')}
        </button>
        {askLogin ? (
          <LoginSheet
            intent={{ kind: 'go', id: event.id }}
            onClose={() => {
              setAskLogin(false);
            }}
          />
        ) : null}
      </>
    );
  }
  if (registered) {
    const canCancel = event.registrationOpen || new Date(event.startsAt) > new Date();
    return (
      <button
        type="button"
        aria-pressed="true"
        disabled={!canCancel || cancel.isPending}
        className={`${BIG} bg-ink border-lime text-lime`}
        onClick={() => {
          cancel.mutate();
        }}
      >
        <Icon name="check" />
        {t('events.registered')}
      </button>
    );
  }
  if (!event.registrationOpen) {
    return <p className={NOTE}>{t(event.spotsLeft === 0 ? 'events.full' : 'events.closed')}</p>;
  }
  return (
    <button
      type="button"
      aria-pressed="false"
      disabled={register.isPending || loading}
      className={`${BIG} bg-lime text-ink border-ink`}
      onClick={() => {
        register.mutate();
      }}
    >
      {t('events.register')}
      <Icon name="arrow" />
    </button>
  );
}
