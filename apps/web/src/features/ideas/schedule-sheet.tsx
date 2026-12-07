import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ENTRY_LABELS, type EntryType, type PublicEventDto } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { errorMessage } from '../../shared/api/errors';
import { cn } from '../../shared/lib/cn';
import { Icon } from '../../shared/ui/icons';
import { Sheet } from '../../shared/ui/sheet';
import { useToast } from '../../shared/ui/toast';
import { chip } from '../../shared/ui/zine';
import { communityApi } from '../community/api';
import { useRefreshCommunity } from '../community/hooks';
import { EVENTS_KEY, eventKey } from '../events/api';
import { fromKyiv, kyivInputs } from '../../shared/lib/kyiv-time';

/** Нова подія — через два тижні о 19:00; перенесення — з поточних даних. */
function initialForm(current: PublicEventDto | undefined) {
  if (current !== undefined) {
    return {
      ...kyivInputs(new Date(current.startsAt)),
      place: current.venueName ?? '',
      price: current.price === null ? '' : String(current.price),
    };
  }
  const soon = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  return { date: kyivInputs(soon).date, time: '19:00', place: '', price: '' };
}

/** Екран 17 «Шторка — Призначити подію». Час — у поясі браузера. */
export function ScheduleSheet({
  ideaId,
  interest,
  current,
  onClose,
}: {
  ideaId: string;
  interest: number;
  /** Є подія — шторка переносить її, а не створює. */
  current?: PublicEventDto;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const refresh = useRefreshCommunity();
  const client = useQueryClient();
  const [form, setForm] = useState(() => initialForm(current));
  const [entry, setEntry] = useState<EntryType>(current?.entry ?? 'free');
  const [error, setError] = useState<string | null>(null);
  const priced = entry === 'ticket' || entry === 'donation';

  const schedule = useMutation({
    mutationFn: (startsAt: Date) =>
      (current === undefined ? communityApi.schedule : communityApi.reschedule)(ideaId, {
        startsAt: startsAt.toISOString(),
        place: form.place,
        entry,
        price: priced ? Number.parseInt(form.price, 10) || null : null,
      }),
    onSuccess: async ({ slug }) => {
      if (current === undefined) {
        toast.success(t('schedule.done', { count: interest }));
        await refresh();
        void navigate(`/events/${slug}`, { state: { backTo: '/profile' } });
        return;
      }
      toast.success(t('schedule.moved'));
      onClose();
      await Promise.all([
        client.invalidateQueries({ queryKey: EVENTS_KEY }),
        client.invalidateQueries({ queryKey: eventKey(slug) }),
        refresh(),
      ]);
    },
    onError: (failure) => {
      setError(errorMessage(failure));
    },
  });

  const field = (key: keyof typeof form, label: string, type: string) => (
    <label className="block text-[11px] font-bold">
      {label}
      <input
        type={type}
        className="mt-1.5 block"
        value={form[key]}
        onChange={(event) => {
          setForm({ ...form, [key]: event.target.value });
        }}
      />
    </label>
  );

  return (
    <Sheet
      title={t(current === undefined ? 'schedule.title' : 'schedule.moveTitle')}
      subtitle={
        current === undefined ? t('schedule.hint', { count: interest }) : t('schedule.moveHint')
      }
      onClose={onClose}
    >
      <form
        noValidate
        className="zine-form zine-paper space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const startsAt = fromKyiv(form.date, form.time);
          if (Number.isNaN(startsAt.getTime()) || form.place.trim().length < 2) {
            setError(t('schedule.fill'));
          } else if (startsAt <= new Date()) setError(t('schedule.past'));
          else if (entry === 'ticket' && !(Number.parseInt(form.price, 10) > 0)) {
            setError(t('schedule.needPrice'));
          } else schedule.mutate(startsAt);
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          {field('date', t('schedule.date'), 'date')}
          {field('time', t('schedule.time'), 'time')}
        </div>
        <p className="!mt-1 font-mono text-[10px] uppercase opacity-70">{t('schedule.kyiv')}</p>
        {field('place', t('schedule.place'), 'text')}
        <div>
          <p className="mb-1.5 font-mono text-[10.5px] font-bold uppercase">
            {t('schedule.entry')}
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ENTRY_LABELS) as EntryType[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={entry === key}
                className={cn(
                  chip(entry === key),
                  entry === key && 'bg-ink! text-lime! border-ink!',
                )}
                onClick={() => {
                  setEntry(key);
                }}
              >
                {ENTRY_LABELS[key]}
              </button>
            ))}
          </div>
        </div>
        {priced ? field('price', t('schedule.price'), 'number') : null}
        {error === null ? null : (
          <p role="alert" className="text-flame font-mono text-xs font-bold uppercase">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={schedule.isPending}
          className="font-display bg-ink text-paper flex h-12 w-full items-center justify-center gap-2 rounded-full font-black uppercase"
        >
          <Icon name="calendar" size={16} />
          {t(current === undefined ? 'schedule.submit' : 'schedule.moveSubmit')}
        </button>
      </form>
    </Sheet>
  );
}
