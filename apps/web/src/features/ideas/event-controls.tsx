import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { Sheet } from '../../shared/ui/sheet';
import { useToast } from '../../shared/ui/toast';
import { btnOutline } from '../../shared/ui/zine';
import { communityApi } from '../community/api';
import { useRefreshCommunity } from '../community/hooks';
import { EVENTS_KEY, eventKey, eventsApi } from '../events/api';
import { ScheduleSheet } from './schedule-sheet';

/** Автор переносить або скасовує подію, що виросла з його ідеї. */
export function EventControls({
  ideaId,
  slug,
  interest,
  editable,
  canReschedule,
  children,
}: {
  ideaId: string;
  slug: string;
  interest: number;
  /** Приховану модератором ідею автор не переносить і не скасовує. */
  editable: boolean;
  canReschedule: boolean;
  /** Блок «Подію призначено»: після скасування його замінює повідомлення. */
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const refresh = useRefreshCommunity();
  const [sheet, setSheet] = useState<'move' | 'cancel' | 'again' | null>(null);
  const close = () => {
    setSheet(null);
  };
  const event = useQuery({ queryKey: eventKey(slug), queryFn: () => eventsApi.get(slug) }).data;
  const cancel = useMutation({
    mutationFn: () => communityApi.cancelEvent(ideaId),
    onSuccess: async () => {
      toast.success(t('schedule.cancelled'));
      close();
      await Promise.all([
        client.invalidateQueries({ queryKey: EVENTS_KEY }),
        client.invalidateQueries({ queryKey: eventKey(slug) }),
        refresh(),
      ]);
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  if (event?.status === 'cancelled') {
    return (
      <div className="mt-5 grid gap-3">
        <p className="text-flame font-bold">{t('schedule.isCancelled')}</p>
        {editable && canReschedule ? (
          <button
            type="button"
            className={btnOutline}
            onClick={() => {
              setSheet('again');
            }}
          >
            {t('schedule.again')}
          </button>
        ) : null}
        {sheet === 'again' ? (
          <ScheduleSheet ideaId={ideaId} interest={interest} onClose={close} />
        ) : null}
      </div>
    );
  }
  if (event === undefined || !editable) return <>{children}</>;
  return (
    <div className="grid gap-3">
      {children}
      <button
        type="button"
        className={btnOutline}
        onClick={() => {
          setSheet('move');
        }}
      >
        {t('schedule.move')}
      </button>
      <button
        type="button"
        className="text-flame font-mono text-xs uppercase underline"
        onClick={() => {
          setSheet('cancel');
        }}
      >
        {t('schedule.cancel')}
      </button>
      {sheet === 'move' ? (
        <ScheduleSheet ideaId={ideaId} interest={interest} current={event} onClose={close} />
      ) : null}
      {sheet === 'cancel' ? (
        <Sheet title={t('schedule.cancelTitle')} onClose={close}>
          <p className="mb-4 text-sm">{t('schedule.cancelText')}</p>
          <button
            type="button"
            disabled={cancel.isPending}
            className="font-display bg-flame text-ink h-12 w-full rounded-full font-black uppercase"
            onClick={() => {
              cancel.mutate();
            }}
          >
            {t('schedule.cancelConfirm')}
          </button>
        </Sheet>
      ) : null}
    </div>
  );
}
