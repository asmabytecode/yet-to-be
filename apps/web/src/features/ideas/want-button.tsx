import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { cn } from '../../shared/lib/cn';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { useIntent } from '../auth/intent';
import { useSession } from '../auth/use-session';
import { communityApi } from '../community/api';
import { COMMUNITY_KEY, useCommunityState, useRefreshCommunity } from '../community/hooks';
import { LoginSheet } from './login-sheet';
import { withInterest } from './optimistic';

/** «Хочу відвідати»; гостю показує шторку «Увійди». */
export function WantButton({ ideaId, className }: { ideaId: string; className?: string }) {
  const { t } = useTranslation();
  const { data: user } = useSession();
  const { data: state } = useCommunityState();
  const refresh = useRefreshCommunity();
  const client = useQueryClient();
  const toast = useToast();
  const [askLogin, setAskLogin] = useState(false);
  const on = state?.interestedIdeaIds.includes(ideaId) ?? false;
  const toggle = useMutation({
    mutationFn: (wanted: boolean) => communityApi.setInterest(ideaId, wanted),
    onMutate: async (wanted) => {
      const filter = { queryKey: [COMMUNITY_KEY] };
      await client.cancelQueries(filter);
      const previous = client.getQueriesData(filter);
      client.setQueriesData(filter, (data) => withInterest(data, ideaId, wanted));
      return { previous };
    },
    onSuccess: (_idea, wanted) => {
      toast.success(t(wanted ? 'ideas.wantToast' : 'ideas.unwantToast'));
    },
    onError: (error, _wanted, context) => {
      // Відкат: сервер відмовив, тож повертаємо попередні числа.
      for (const [key, data] of context?.previous ?? []) client.setQueryData(key, data);
      toast.error(errorMessage(error));
    },
    onSettled: refresh,
  });
  useIntent({ kind: 'want', id: ideaId }, state !== undefined, () => {
    if (!on) toggle.mutate(true);
  });

  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        disabled={toggle.isPending}
        className={cn(
          'font-display border-ink flex h-11 items-center justify-center gap-2 rounded-full border-2 px-5 text-xs font-black uppercase active:scale-97',
          on ? 'bg-ink text-lime' : 'bg-lime text-ink',
          className,
        )}
        onClick={() => {
          if (!user) setAskLogin(true);
          else toggle.mutate(!on);
        }}
      >
        {on ? <Icon name="check" size={14} /> : null}
        {t(on ? 'ideas.wanted' : 'ideas.want')}
      </button>
      {askLogin ? (
        <LoginSheet
          intent={{ kind: 'want', id: ideaId }}
          onClose={() => {
            setAskLogin(false);
          }}
        />
      ) : null}
    </>
  );
}
