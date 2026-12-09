import cheeky from '../../assets/mascots/mascot-cheeky.svg';
import nonchalant from '../../assets/mascots/mascot-nonchalant.svg';
import rebel from '../../assets/mascots/mascot-rebel.svg';
import riot from '../../assets/mascots/mascot-riot.svg';
import { cn } from '../lib/cn';

const MOODS = { nonchalant, cheeky, rebel, riot };
export type MascotMood = keyof typeof MOODS;

export function Mascot({ mood, className }: { mood: MascotMood; className?: string }) {
  return (
    <img
      src={MOODS[mood]}
      alt=""
      width={920}
      height={750}
      draggable={false}
      className={cn('pointer-events-none h-auto select-none', className)}
    />
  );
}
