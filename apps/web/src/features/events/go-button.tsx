import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { PublicEventSummary } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { cn } from '../../shared/lib/cn';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { useIntent } from '../auth/intent';
import { useSession } from '../auth/use-session';
import { COMMUNITY_KEY, useCommunityState } from '../community/hooks';
import { LoginSheet } from '../ideas/login-sheet';
import { EVENTS_KEY, eventsApi, MY_REGISTRATIONS_KEY } from './api';

/** «Я піду» прямо на квитку: другий тап знімає браслет. */
export function GoButton({ event }: { event: Pick<PublicEventSummary, 'id'> }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const { data: user } = useSession();
  const { data: state } = useCommunityState();
  const [askLogin, setAskLogin] = useState(false);
  const on = state?.goingEventIds.includes(event.id) ?? false;
  const toggle = useMutation({
    mutationFn: async (going: boolean) => {
      if (going) await eventsApi.register(event.id);
      else await eventsApi.cancel(event.id);
    },
    onSuccess: (_result, going) => {
      toast.success(t(going ? 'events.registeredToast' : 'events.cancelledToast'));
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
    onSettled: async () => {
      await Promise.all(
        [[COMMUNITY_KEY], EVENTS_KEY, MY_REGISTRATIONS_KEY].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
  useIntent({ kind: 'go', id: event.id }, state !== undefined, () => {
    if (!on) toggle.mutate(true);
  });

  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        disabled={toggle.isPending}
        className={cn(
          'font-display border-ink flex h-[38px] items-center gap-1.5 rounded-full border-2 px-4 text-xs font-black whitespace-nowrap uppercase active:scale-97',
          on ? 'bg-ink text-lime' : 'bg-lime text-ink',
        )}
        onClick={() => {
          if (!user) setAskLogin(true);
          else toggle.mutate(!on);
        }}
      >
        {on ? <Icon name="check" size={14} /> : null}
        {t(on ? 'events.goingShort' : 'events.go')}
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
