import type { IdeaDto } from '@yet-to-be/shared';
import { Link } from 'react-router-dom';
import { Icon } from '../../shared/ui/icons';
import { IdeaCover } from './cover';

/** Рядок ідеї в списках «Моє» й «Профіль»; `accent` — кольоровий рядок знизу. */
export function IdeaRow({
  idea,
  to,
  note,
  accent,
}: {
  idea: IdeaDto;
  to: string;
  note: string;
  accent?: { text: string; className: string } | undefined;
}) {
  return (
    <Link
      to={to}
      className="border-paper/20 flex items-center gap-3 rounded-2xl border-[1.5px] p-2.5"
    >
      <span className="h-[60px] w-[60px] shrink-0 overflow-hidden rounded-[10px]">
        <IdeaCover idea={idea} width={60} height={60} className="block h-full w-full" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="font-display text-sm leading-tight break-words uppercase">{idea.title}</b>
        <span className="text-paper/50 font-mono text-[10px] uppercase">{note}</span>
        {accent === undefined ? null : (
          <span className={`font-mono text-[10px] uppercase ${accent.className}`}>
            ● {accent.text}
          </span>
        )}
      </span>
      <Icon name="right" size={18} />
    </Link>
  );
}
