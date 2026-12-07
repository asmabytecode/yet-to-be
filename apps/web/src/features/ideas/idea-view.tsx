import {
  CATEGORY_LABELS,
  IDEA_STATUS_LABELS,
  type IdeaDto,
  RESOURCE_LABELS,
} from '@yet-to-be/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from '../../shared/lib/cn';
import { shareLink } from '../../shared/lib/share';
import { Doodle, HeroFrame, Section, StatPill, Sticker, TapeStrip } from '../../shared/ui/decor';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { Avatar } from './avatar';
import { IdeaCover } from './cover';
import { ideaNumber } from './number';

const CELLS = Array.from({ length: 20 }, (_, index) => index);

/** Смужка з 20 клітинок: поступ до цілі. */
export function Cells({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="mt-3 grid grid-cols-[repeat(20,1fr)] gap-[3px]"
    >
      {CELLS.map((cell) => (
        <i
          key={cell}
          className={cn(
            'h-3 rounded-sm',
            cell < Math.round(percent / 5) ? 'bg-lime' : 'bg-paper/20',
          )}
        />
      ))}
    </div>
  );
}

/** Вміст сторінки ідеї; той самий у попередньому перегляді перед публікацією. */
export function IdeaView({
  idea,
  mine = false,
  wanted = false,
  back,
  shareUrl,
}: {
  idea: IdeaDto;
  /** Що копіює «Поділитися», якщо адреса сторінки для цього не годиться (перегляд). */
  shareUrl?: string;
  mine?: boolean;
  wanted?: boolean;
  /** Кнопка «Назад» поверх обкладинки. */
  back?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const count = idea.interestCount;
  const goal = idea.goal ?? 0;
  const percent = goal > 0 ? Math.min(100, Math.round((count / goal) * 100)) : 0;
  const found = idea.resources.filter((resource) => idea.covered.includes(resource)).length;
  const number = ideaNumber(idea.number);
  const fund = idea.fundUrl?.startsWith('https://') === true ? idea.fundUrl : null;
  const money = (value: number) => value.toLocaleString('uk-UA');
  const sums =
    idea.fundNeed !== null
      ? t('ideas.fundSums', { got: money(idea.fundGot ?? 0), need: money(idea.fundNeed) })
      : idea.fundGot !== null
        ? t('ideas.fundGot', { got: money(idea.fundGot) })
        : null;

  return (
    <>
      <div className="relative -mx-4 md:mx-0">
        <IdeaCover idea={idea} height={340} className="block h-[340px] max-h-[55dvh] w-full" />
        <HeroFrame />
        {back}
        <Sticker
          className={cn(
            'absolute top-5 left-[68px] -rotate-6',
            idea.status === 'interest' ? 'bg-paper' : 'bg-lime',
          )}
        >
          {IDEA_STATUS_LABELS[idea.status].toLowerCase()}
        </Sticker>
        <TapeStrip
          text={`№${number}`}
          className="bg-pink absolute -right-1 bottom-8 w-40 -rotate-6"
        />
      </div>
      <p className="text-paper/70 mt-5 font-mono text-[10.5px] tracking-wider uppercase">
        {CATEGORY_LABELS[idea.category]} / {idea.city.name} / {t('ideas.number', { number })}
      </p>
      <h1 className="mt-2.5 mb-3 text-4xl leading-[0.9] break-words">{idea.title}</h1>
      {idea.eventSlug === null ? null : (
        <Link
          to={`/events/${idea.eventSlug}`}
          className="bg-flame text-ink inline-block rounded-full px-4 py-2 text-sm font-bold"
        >
          {t('ideas.toTicket')} →
        </Link>
      )}
      <div className="border-paper/20 mt-4 flex items-center gap-3 rounded-2xl border-[1.5px] px-3.5 py-3">
        <Avatar name={idea.authorName} seed={idea.authorHandle} large />
        <p className="min-w-0 flex-1">
          <b className="font-display block truncate text-sm uppercase">{idea.authorName}</b>
          <span className="text-paper/50 block truncate font-mono text-[10px] uppercase">
            @{idea.authorHandle} · {t(mine ? 'ideas.authorYou' : 'ideas.author')}
          </span>
        </p>
        <button
          type="button"
          aria-label={t('app.share')}
          className="border-paper/50 grid h-10 w-10 shrink-0 place-items-center rounded-full border-[1.5px]"
          onClick={() => {
            void shareLink(shareUrl).then((copied) => {
              if (copied) toast.success(t('app.linkCopied'));
              else toast.error(t('app.copyFailed'));
            });
          }}
        >
          <Icon name="share" size={17} />
        </button>
      </div>

      <Section>{t('ideas.about')}</Section>
      <p className="text-paper/70 text-[15px] leading-relaxed break-words whitespace-pre-line">
        {idea.description}
      </p>

      <Section>{t('ideas.interestTitle')}</Section>
      <div className="flex flex-wrap gap-2">
        <StatPill
          tone="lime"
          value={count}
          label={`${t('ideas.wantsPill')}${wanted && !mine ? ` · ${t('ideas.andYou')}` : ''}`}
        >
          <Doodle kind="ring" className="text-pink -top-3 -left-4 w-36" />
        </StatPill>
        {goal > 0 ? (
          <StatPill value={`${String(percent)}%`} label={t('ideas.ofGoal', { goal })} />
        ) : null}
        <StatPill
          value={`${String(found)}/${String(idea.resources.length)}`}
          label={t('ideas.resources')}
        />
      </div>
      {goal > 0 ? <Cells percent={percent} label={t('ideas.ofGoal', { goal })} /> : null}

      <Section>{t('ideas.missing')}</Section>
      {idea.resources.length === 0 ? (
        <p className="text-paper/50 font-mono text-[10.5px] uppercase">{t('ideas.noResources')}</p>
      ) : (
        <ul>
          {idea.resources.map((resource) => {
            const ok = idea.covered.includes(resource);
            return (
              <li
                key={resource}
                className="border-paper/20 flex items-center gap-3 border-b py-3 text-[15px] font-medium"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid h-[22px] w-[22px] shrink-0 place-items-center rounded border-2',
                    ok ? 'bg-lime border-lime text-ink' : 'border-paper',
                  )}
                >
                  {ok ? <Icon name="check" size={14} /> : null}
                </span>
                {RESOURCE_LABELS[resource]}
                <span
                  className={cn(
                    'font-hand ml-auto text-[21px]',
                    ok ? 'text-lime' : 'text-paper/50',
                  )}
                >
                  {ok ? t('ideas.found') : t('ideas.searching')}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {idea.needs === null || idea.needs === '' ? null : (
        <p className="text-paper/70 mt-2.5 text-sm whitespace-pre-line">{idea.needs}</p>
      )}

      {fund === null ? null : (
        <>
          <Section>{t('ideas.fundTitle')}</Section>
          <a
            href={fund}
            target="_blank"
            rel="nofollow noreferrer noopener"
            aria-label={t('ideas.fundLink')}
            className="bg-lime text-ink border-ink flex items-center gap-3 rounded-2xl border-2 px-4 py-3.5 shadow-[4px_4px_0_var(--color-pink)]"
          >
            <Icon name="link" size={22} />
            <span className="min-w-0 flex-1">
              <b className="font-display block uppercase">{t('ideas.fundExternal')}</b>
              <span className="block truncate font-mono text-[10px] uppercase">
                {sums ?? fund.replace('https://', '')}
              </span>
            </span>
            <Icon name="arrow" size={18} />
          </a>
        </>
      )}
    </>
  );
}
