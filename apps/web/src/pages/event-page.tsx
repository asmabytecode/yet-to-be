import { useQuery } from '@tanstack/react-query';
import { CATEGORY_LABELS, type PublicEventBlock, type PublicEventDto } from '@yet-to-be/shared';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { communityApi } from '../features/community/api';
import { COMMUNITY_KEY, useCommunityState } from '../features/community/hooks';
import { eventKey, eventsApi } from '../features/events/api';
import { Comments } from '../features/events/comments';
import { RegistrationPanel, useRegistered } from '../features/events/registration-panel';
import { entryText, stubParts } from '../features/events/ticket';
import { Cover, hashSeed } from '../features/ideas/cover';
import { errorMessage } from '../shared/api/errors';
import { shareLink } from '../shared/lib/share';
import { Card, Spinner } from '../shared/ui/card';
import {
  ActionBar,
  BackButton,
  Barcode,
  HeroFrame,
  Section,
  StatPill,
  Sticker,
} from '../shared/ui/decor';
import { Icon } from '../shared/ui/icons';
import { SafeMarkdown, safeUrl } from '../shared/ui/markdown';
import { useToast } from '../shared/ui/toast';

function ExternalLink({ url, children }: { url: string; children: string }) {
  const href = safeUrl(url);
  if (href === null) return <span>{children}</span>;
  return (
    <a href={href} rel="nofollow noopener noreferrer" className="text-lime break-all underline">
      {children}
    </a>
  );
}

function Blocks({ blocks }: { blocks: PublicEventBlock[] }) {
  const { t } = useTranslation();
  const agenda = blocks.filter((block) => block.type === 'agenda_item');
  const speakers = blocks.filter((block) => block.type === 'speaker');
  const links = blocks.filter((block) => block.type === 'link');
  const texts = blocks.filter((block) => block.type === 'text');
  return (
    <>
      {texts.map((block, index) => (
        // У публічному DTO блоки без id; порядок фіксований сервером, тож індекс — стабільний ключ.
        <SafeMarkdown key={String(index)}>{block.body}</SafeMarkdown>
      ))}
      {agenda.length === 0 ? null : (
        <section aria-labelledby="agenda" className="space-y-2">
          <h2 id="agenda" className="text-xl font-black">
            {t('events.agenda')}
          </h2>
          <ol className="space-y-2">
            {agenda.map((item, index) => (
              <li key={`${String(index)}-${item.time}`} className="flex gap-3">
                <span className="w-14 shrink-0 font-mono text-sm text-paper/60">{item.time}</span>
                <div>
                  <p className="font-medium">{item.title}</p>
                  {item.description === null ? null : (
                    <p className="text-sm text-paper/70">{item.description}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      {speakers.length === 0 ? null : (
        <section aria-labelledby="speakers" className="space-y-3">
          <h2 id="speakers" className="text-xl font-black">
            {t('events.speakers')}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {speakers.map((speaker, index) => (
              <li key={`${String(index)}-${speaker.name}`} className="flex gap-3">
                {speaker.photo?.thumb === undefined ? null : (
                  <img
                    src={speaker.photo.thumb}
                    alt=""
                    className="h-16 w-16 rounded-full object-cover"
                    loading="lazy"
                  />
                )}
                <div>
                  <p className="font-medium">{speaker.name}</p>
                  {speaker.role === null ? null : (
                    <p className="text-sm text-paper/60">{speaker.role}</p>
                  )}
                  {speaker.bio === null ? null : (
                    <p className="mt-1 text-sm text-paper/75">{speaker.bio}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {links.length === 0 ? null : (
        <section aria-labelledby="links" className="space-y-2">
          <h2 id="links" className="text-xl font-black">
            {t('events.links')}
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            {links.map((link, index) => (
              <li key={`${String(index)}-${link.url}`}>
                <ExternalLink url={link.url}>{link.label}</ExternalLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Велика обкладинка: фото організатора або намальований постер. */
function Hero({ event, was }: { event: PublicEventDto; was: boolean }) {
  const { t } = useTranslation();
  const photo = event.cover?.lg ?? event.cover?.md;
  return (
    <div className="relative -mx-4 -mt-3 md:mx-0 md:mt-0">
      {photo === undefined ? (
        <Cover
          palette={hashSeed(event.id) % 6}
          word={event.category === null ? t('events.afisha') : CATEGORY_LABELS[event.category]}
          seed={event.id}
          height={340}
          className="block h-[340px] max-h-[55dvh] w-full"
        />
      ) : (
        <img src={photo} alt="" className="block h-[340px] max-h-[55dvh] w-full object-cover" />
      )}
      <HeroFrame />
      <BackButton fallback="/events" className="absolute top-3 left-3.5" />
      <Sticker className="bg-flame absolute top-5 left-[68px] -rotate-3">
        {t('events.inAfisha')}
      </Sticker>
      {was ? (
        <Sticker className="bg-pink absolute top-[70px] right-6 rotate-6">
          {t('events.wasInterested')}
        </Sticker>
      ) : null}
    </div>
  );
}

const META = 'text-ink/70 flex items-center gap-1.5 font-mono text-[10px] uppercase';

/** Квиток із датою, місцем і умовами. */
function DetailTicket({ event, registered }: { event: PublicEventDto; registered: boolean }) {
  const { t } = useTranslation();
  const date = stubParts(event.startsAt, event.timezone);
  const place = [event.cityName, event.venueName, event.address].filter(Boolean).join(' · ');
  const entry = entryText(event);
  return (
    <div className="ticket-cut bg-paper text-ink mt-4 grid grid-cols-[84px_1fr] overflow-hidden rounded-[14px]">
      <p className="bg-lime border-ink flex flex-col items-center justify-center gap-1 border-r-2 border-dashed px-1 py-3 font-mono text-[10px] font-bold tracking-widest uppercase">
        <span>{date.weekday}</span>
        <b className="font-display text-[40px] leading-[0.85] font-black tracking-tighter">
          {date.day}
        </b>
        <span>{date.month}</span>
      </p>
      <div className="flex min-w-0 flex-col gap-2 px-3.5 py-3.5">
        <p className={META}>
          <Icon name="clock" size={12} />
          {t('events.startsAt', { time: date.time })}
        </p>
        {place === '' ? null : (
          <p className={META}>
            <Icon name="pin" size={12} />
            <span className="break-words">{place}</span>
          </p>
        )}
        {entry === null ? null : (
          <p className={META}>
            <Icon name="ticket" size={12} />
            {entry}
          </p>
        )}
        <div className="flex items-end justify-between gap-2 pt-1">
          <Barcode className="w-[150px] min-w-0 shrink" />
          <span className="shrink-0 font-mono text-[10.5px] font-bold uppercase">
            {t(registered ? 'events.yoursTicket' : 'events.freeTicket')}
          </span>
        </div>
      </div>
    </div>
  );
}

function EventView({ event }: { event: PublicEventDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { data: state } = useCommunityState();
  const { registered } = useRegistered(event.id);
  const origin = useQuery({
    queryKey: [COMMUNITY_KEY, 'event-origin', event.slug],
    queryFn: () => communityApi.eventOrigin(event.slug),
  }).data?.idea;
  const was = state?.interestedEventIds.includes(event.id) ?? false;
  const trail = [
    t('events.afisha'),
    event.category === null ? null : CATEGORY_LABELS[event.category],
    event.cityName,
  ].filter(Boolean);

  return (
    <article className="mx-auto max-w-2xl">
      <Hero event={event} was={was} />
      <p className="text-paper/70 mt-5 font-mono text-[10.5px] tracking-wider uppercase">
        {trail.join(' / ')}
      </p>
      <h1 className="mt-2.5 mb-3 text-4xl leading-[0.9] break-words">{event.title}</h1>
      <DetailTicket event={event} registered={registered} />
      {event.onlineUrl === null ? null : (
        <p className="mt-3">
          <ExternalLink url={event.onlineUrl}>{t('events.joinOnline')}</ExternalLink>
        </p>
      )}

      <Section>{t('events.whoGoes')}</Section>
      <div className="flex flex-wrap gap-2">
        <StatPill
          tone="lime"
          value={event.goingCount}
          label={`${t('events.going', { count: event.goingCount })}${registered ? ` · ${t('ideas.andYou')}` : ''}`}
        />
        {origin ? <StatPill value={origin.interestCount} label={t('events.supported')} /> : null}
      </div>
      <p className="text-paper/50 mt-2 font-mono text-[10px] uppercase">
        {event.spotsLeft === null
          ? t('events.unlimited')
          : t('events.spotsLeft', { count: event.spotsLeft })}
      </p>
      {origin ? (
        <p className="mt-4 flex gap-2 rounded-[10px] border-[1.5px] border-dashed px-3 py-2.5 font-mono text-[10.5px] leading-normal uppercase opacity-80">
          <Icon name="spark" size={14} />
          <span>{t('events.fromIdea')}</span>
        </p>
      ) : null}

      <div className="space-y-6">
        {event.description === null && event.blocks.length === 0 ? null : (
          <Section>{t('events.about')}</Section>
        )}
        {event.description === null ? null : <SafeMarkdown>{event.description}</SafeMarkdown>}
        <Blocks blocks={event.blocks} />
      </div>
      <Comments eventId={event.id} />
      <p className="text-paper/50 mt-6 pb-4 font-mono text-[10px] uppercase">
        {t('events.timezone', { zone: event.timezone })}
      </p>

      <ActionBar>
        <RegistrationPanel event={event} />
        <button
          type="button"
          aria-label={t('app.share')}
          className="bg-ink border-paper grid h-[50px] w-[50px] !flex-none place-items-center rounded-full border-2"
          onClick={() => {
            void shareLink().then((copied) => {
              if (copied) toast.success(t('app.linkCopied'));
              else toast.error(t('app.copyFailed'));
            });
          }}
        >
          <Icon name="share" size={18} />
        </button>
      </ActionBar>
    </article>
  );
}

export function EventPage() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const query = useQuery({ queryKey: eventKey(slug), queryFn: () => eventsApi.get(slug) });
  if (query.isPending) return <Spinner label={t('app.loading')} />;
  if (query.isError) {
    return (
      <Card className="space-y-2">
        <p role="alert">{errorMessage(query.error)}</p>
        <Link to="/events" className="text-lime text-sm underline">
          {t('events.back')}
        </Link>
      </Card>
    );
  }
  return <EventView event={query.data} />;
}
