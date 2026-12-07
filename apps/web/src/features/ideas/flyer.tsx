import {
  CATEGORY_LABELS,
  type IdeaDto,
  IDEA_STATUS_LABELS,
  RESOURCE_LABELS,
} from '@yet-to-be/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from '../../shared/lib/cn';
import { Sticker, TapeStrip } from '../../shared/ui/decor';
import { Icon } from '../../shared/ui/icons';
import { useCommunityState } from '../community/hooks';
import { Avatar } from './avatar';
import { IdeaCover } from './cover';
import { ideaNumber } from './number';
import { WantButton } from './want-button';

const TILT = [
  '-rotate-[1.4deg]',
  'rotate-[1.1deg]',
  '-rotate-[0.7deg]',
  'rotate-[1.5deg]',
  '-rotate-[1.2deg]',
  'rotate-[0.8deg]',
];
const TAPE = ['bg-lime', 'bg-pink', 'bg-paper', 'bg-lime', 'bg-flame', 'bg-pink'];

/** Флаєр ідеї: паперова картка зі скотчем, постером, рваним краєм і нахилом. */
export function Flyer({ idea, index }: { idea: IdeaDto; index: number }) {
  const { t } = useTranslation();
  const { data: state } = useCommunityState();
  const wanted = state?.interestedIdeaIds.includes(idea.id) ?? false;
  const mine = state?.ownIdeaIds.includes(idea.id) ?? false;
  return (
    <article
      className={cn(
        'relative h-full pt-1.5 drop-shadow-[0_10px_14px_rgb(0_0_0/0.55)]',
        TILT.at(index % TILT.length),
      )}
    >
      <TapeStrip
        text="YET TO BE"
        className={cn(
          'absolute top-0 left-1/2 w-32 -translate-x-1/2 rotate-3',
          TAPE.at(index % TAPE.length),
        )}
      />
      {wanted || mine ? (
        <Sticker
          className={cn(
            'absolute top-36 right-3.5',
            mine ? 'bg-pink -rotate-6' : 'bg-lime rotate-6',
          )}
        >
          {t(mine ? 'ideas.yours' : 'ideas.youreIn')}
        </Sticker>
      ) : null}
      <div className="torn-bottom bg-paper text-ink flex h-full flex-col">
        <IdeaCover idea={idea} className="border-ink block h-44 w-full border-b-2" />
        <div className="flex flex-1 flex-col gap-2.5 px-4 pt-3 pb-6">
          <p className="text-ink/70 flex justify-between gap-2 font-mono text-[10px] uppercase">
            <span>
              №{ideaNumber(idea.number)} · {CATEGORY_LABELS[idea.category]}
            </span>
            <span className="flex items-center gap-1">
              <Icon name="pin" size={11} />
              {idea.city.name}
            </span>
          </p>
          <h2 className="text-2xl leading-[0.95] font-black break-words">
            <Link to={`/ideas/${idea.id}`} className="after:absolute after:inset-0">
              {idea.title}
            </Link>
          </h2>
          <p className="flex items-center gap-2 font-mono text-[10.5px] uppercase">
            <Avatar name={idea.authorName} seed={idea.authorHandle} />
            <span className="min-w-0 truncate">
              @{idea.authorHandle} · {idea.authorName}
            </span>
          </p>
          <p className="line-clamp-2 text-[13.5px] leading-snug">{idea.description}</p>
          <ul className="flex flex-wrap gap-1.5">
            {idea.resources.map((resource) => {
              const found = idea.covered.includes(resource);
              return (
                <li
                  key={resource}
                  className={cn(
                    'border-ink rounded-md border-[1.5px] px-2 py-1 font-mono text-[10px] font-bold uppercase',
                    found ? 'bg-ink text-lime' : 'border-dashed',
                  )}
                >
                  {found ? '✓' : '+'} {RESOURCE_LABELS[resource]}
                </li>
              );
            })}
          </ul>
          <div className="mt-auto flex items-center justify-between gap-2">
            <p className="border-ink flex items-baseline gap-1.5 rounded-full border-2 px-3 py-1">
              <b className="font-display text-[22px] leading-none font-black">
                {idea.interestCount}
              </b>
              <span className="font-mono text-[9.5px] font-bold uppercase">
                {t('ideas.interested')}
              </span>
            </p>
            {mine ? (
              <span className="font-mono text-[10px] font-bold uppercase">
                {IDEA_STATUS_LABELS[idea.status]}
              </span>
            ) : (
              <div className="relative z-10">
                <WantButton ideaId={idea.id} />
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
