import { useMutation, useQuery } from '@tanstack/react-query';
import { type OfferDto, type OwnIdeaDto, type Resource, RESOURCE_LABELS } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { communityApi } from '../features/community/api';
import { COMMUNITY_KEY, useRefreshCommunity } from '../features/community/hooks';
import { Avatar } from '../features/ideas/avatar';
import { IdeaCover } from '../features/ideas/cover';
import { EventControls } from '../features/ideas/event-controls';
import { Cells } from '../features/ideas/idea-view';
import { ideaNumber } from '../features/ideas/number';
import { ScheduleSheet } from '../features/ideas/schedule-sheet';
import { errorMessage } from '../shared/api/errors';
import { cn } from '../shared/lib/cn';
import { copyText } from '../shared/lib/share';
import { Spinner } from '../shared/ui/card';
import { BackButton, Doodle, Section, StatPill, Sticker, TapeStrip } from '../shared/ui/decor';
import { Icon } from '../shared/ui/icons';
import { Sheet } from '../shared/ui/sheet';
import { useToast } from '../shared/ui/toast';
import { btnLime, btnOutline } from '../shared/ui/zine';

const TILT = ['-rotate-1', 'rotate-1', '-rotate-[0.6deg]'];
const TAPES = ['bg-lime', 'bg-pink', 'bg-paper ring-ink ring-1'];

/** Посилання на чат лише для коректного імені користувача Telegram. */
function telegramLink({ contactType, contact }: OfferDto): string | null {
  const name = /^(?:@|https:\/\/t\.me\/)?([a-zA-Z0-9_]{5,32})$/.exec(contact.trim())?.[1];
  return contactType === 'telegram' && name !== undefined ? `https://t.me/${name}` : null;
}

function Offer({ offer, idea, index }: { offer: OfferDto; idea: OwnIdeaDto; index: number }) {
  const { t } = useTranslation();
  const toast = useToast();
  const refresh = useRefreshCommunity();
  const found = useMutation({
    mutationFn: (resource: Resource) => communityApi.cover(idea.id, resource),
    onSuccess: async (_result, resource) => {
      toast.success(t('myIdea.markFound', { type: RESOURCE_LABELS[resource] }));
      await refresh();
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  return (
    <li className={cn('bg-paper text-ink relative rounded p-4 pt-6', TILT.at(index % 3))}>
      <TapeStrip
        text={t('myIdea.tape')}
        className={cn('absolute -top-3 left-5 w-[110px] -rotate-3', TAPES.at(index % 3))}
      />
      {offer.isNew ? (
        <Sticker className="bg-pink absolute -top-2 right-2.5 rotate-6 text-base">
          {t('myIdea.new')}
        </Sticker>
      ) : null}
      <p className="flex items-center gap-2.5">
        <Avatar name={offer.helperName} large />
        <b className="font-display text-[15px] break-words uppercase">{offer.helperName}</b>
      </p>
      <p className="mt-2 flex flex-wrap gap-1.5">
        {offer.types.map((type) => (
          <span
            key={type}
            className="border-ink rounded-md border-[1.5px] border-dashed px-2 py-1 font-mono text-[10px] font-bold uppercase"
          >
            {RESOURCE_LABELS[type]}
          </span>
        ))}
      </p>
      <p className="my-2 text-sm break-words">{offer.message}</p>
      <p className="border-ink flex items-center gap-2 rounded-lg border px-2 py-1.5 font-mono text-xs">
        <span className="bg-ink text-paper rounded px-1.5 uppercase">{offer.contactType}</span>
        <span className="flex-1 break-all">{offer.contact}</span>
        {telegramLink(offer) === null ? null : (
          <a
            href={telegramLink(offer) ?? undefined}
            target="_blank"
            rel="noreferrer noopener"
            className="font-bold underline"
          >
            {t('myIdea.write')}
          </a>
        )}
        <button
          type="button"
          className="font-bold underline"
          onClick={() => {
            void copyText(offer.contact).then((copied) => {
              if (copied) toast.success(t('myIdea.contactCopied'));
              else toast.error(t('app.copyFailed'));
            });
          }}
        >
          {t('myIdea.copy')}
        </button>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {offer.types
          .filter((type) => idea.resources.includes(type))
          .map((type) =>
            idea.covered.includes(type) ? (
              <p key={type} className="font-hand text-2xl">
                ✓ {t('myIdea.found', { type: RESOURCE_LABELS[type] })}
              </p>
            ) : (
              <button
                key={type}
                type="button"
                disabled={found.isPending}
                className="font-display border-ink flex min-h-[38px] items-center gap-2 rounded-full border-2 px-4 py-1.5 text-xs font-black uppercase"
                onClick={() => {
                  found.mutate(type);
                }}
              >
                <Icon name="check" size={14} />
                {t('myIdea.markFound', { type: RESOURCE_LABELS[type] })}
              </button>
            ),
          )}
      </div>
    </li>
  );
}

function Manage({ idea }: { idea: OwnIdeaDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const refresh = useRefreshCommunity();
  const [sheet, setSheet] = useState<'schedule' | 'delete' | null>(null);
  const close = () => {
    setSheet(null);
  };
  const remove = useMutation({
    mutationFn: () => communityApi.remove(idea.id),
    onSuccess: async () => {
      toast.success(t('myIdea.deleted'));
      void navigate('/profile', { replace: true });
      await refresh();
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  const percent =
    idea.goal === null ? null : Math.min(100, Math.round((idea.interestCount / idea.goal) * 100));

  return (
    <div className="mx-auto max-w-2xl">
      <BackButton fallback="/profile" className="mb-3" />
      <div className="mb-[18px] flex items-center gap-3">
        <span className="border-paper h-[70px] w-[70px] shrink-0 -rotate-[4deg] overflow-hidden rounded-[10px] border-2">
          <IdeaCover idea={idea} width={70} height={70} className="block h-full w-full" />
        </span>
        <div className="min-w-0">
          <p className="text-paper/50 font-mono text-[10.5px] uppercase">
            {t('myIdea.label', { number: ideaNumber(idea.number) })}
          </p>
          <h1 className="mt-1 text-[22px] leading-tight break-words">{idea.title}</h1>
        </div>
      </div>
      {idea.hiddenReason === null ? null : (
        <p role="status" className="bg-flame text-ink mt-4 rounded-xl p-4 font-bold">
          {t('myIdea.hidden', { reason: idea.hiddenReason })}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <StatPill tone="lime" value={idea.interestCount} label={t('myIdea.want')} />
        {percent === null ? null : (
          <StatPill
            value={`${String(percent)}%`}
            label={t('myIdea.goalPill', { goal: idea.goal })}
          />
        )}
        <StatPill tone="pink" value={`+${String(idea.weekInterest)}`} label={t('myIdea.week')}>
          <Doodle kind="crown" className="-top-5 -right-2 w-[34px] rotate-[14deg]" />
        </StatPill>
      </div>
      {percent === null ? null : <Cells percent={percent} label={t('myIdea.progress')} />}
      {idea.status === 'scheduled' && idea.eventSlug !== null ? (
        <EventControls
          ideaId={idea.id}
          slug={idea.eventSlug}
          interest={idea.interestCount}
          editable={idea.hiddenReason === null}
          canReschedule={idea.canReschedule}
        >
          <p className="bg-lime text-ink mt-5 rounded-xl p-4 font-bold">
            {t('myIdea.scheduled')}{' '}
            <Link to={`/events/${idea.eventSlug}`} className="underline">
              {t('ideas.toTicket')}
            </Link>
          </p>
        </EventControls>
      ) : idea.status === 'scheduled' ? (
        <p className="bg-lime text-ink mt-5 rounded-xl p-4 font-bold">{t('myIdea.scheduled')}</p>
      ) : idea.hiddenReason === null ? (
        <>
          {percent === 100 ? (
            <p className="font-hand text-lime mt-5 -mb-2 -rotate-2 text-center text-3xl font-bold">
              {t('myIdea.goalReached')}
            </p>
          ) : null}
          <button
            type="button"
            className={`${btnLime} mt-5 w-full gap-2 shadow-[4px_4px_0_var(--color-pink)]`}
            onClick={() => {
              setSheet('schedule');
            }}
          >
            <Icon name="calendar" size={16} />
            {t('myIdea.toEvent')}
          </button>
          <p className="text-paper/50 mt-2 text-center font-mono text-[10px] uppercase">
            {t('myIdea.toEventHint', { count: idea.interestCount })}
          </p>
        </>
      ) : null}

      <Section>{t('myIdea.offers', { count: idea.offers.length })}</Section>
      {idea.offers.length === 0 ? <p className="text-paper/50">{t('myIdea.noOffers')}</p> : null}
      <ul className="space-y-5">
        {idea.offers.map((offer, index) => (
          <Offer key={offer.id} offer={offer} idea={idea} index={index} />
        ))}
      </ul>
      <p className="mt-[18px] flex gap-2 rounded-[10px] border-[1.5px] border-dashed p-3 font-mono text-[10px] uppercase opacity-80">
        <Icon name="lock" size={14} className="shrink-0" />
        {t('myIdea.privacy')}
      </p>
      <div className="mt-4 grid gap-3">
        {idea.hiddenReason === null ? (
          <Link to={`/ideas/${idea.id}`} className={`${btnOutline} gap-2`}>
            <Icon name="eye" size={16} />
            {t('myIdea.asOthers')}
          </Link>
        ) : null}
        <Link to={`/my-idea/${idea.id}/edit`} className={btnOutline}>
          {t('create.edit')}
        </Link>
        <button
          type="button"
          className="text-flame font-mono text-xs uppercase underline"
          onClick={() => {
            setSheet('delete');
          }}
        >
          {t('myIdea.delete')}
        </button>
      </div>
      {sheet === 'schedule' ? (
        <ScheduleSheet ideaId={idea.id} interest={idea.interestCount} onClose={close} />
      ) : null}
      {sheet === 'delete' ? (
        <Sheet title={t('myIdea.deleteTitle')} onClose={close}>
          <p className="mb-4 text-sm">{t('myIdea.deleteText')}</p>
          <button
            type="button"
            disabled={remove.isPending}
            className="font-display bg-flame text-ink h-12 w-full rounded-full font-black uppercase"
            onClick={() => {
              remove.mutate();
            }}
          >
            {t('myIdea.deleteConfirm')}
          </button>
        </Sheet>
      ) : null}
    </div>
  );
}

/** Екран 16 «Моя ініціатива»: пропозиції допомоги й перетворення на подію. */
export function MyIdeaPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: [COMMUNITY_KEY, 'mine', id],
    queryFn: () => communityApi.myIdea(id),
  });
  if (query.isPending) return <Spinner label={t('app.loading')} />;
  if (query.isError) return <h1 className="text-3xl">{t('ideas.notFound')}</h1>;
  return <Manage idea={query.data} />;
}
