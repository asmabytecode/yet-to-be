import { CATEGORY_LABELS, type IdeaDto } from '@yet-to-be/shared';
import { useId, useState, type ReactNode } from 'react';
import { cn } from '../../shared/lib/cn';

const INK = '#0e0d10';
const PAPER = '#efeae0';
const LIME = '#d4ff3a';
const PINK = '#ff3d8b';
const RED = '#ff4a1c';

/** [фон, слово й бризки, фігура] — 6 палітр із прототипу. */
const PALETTES = [
  [PINK, INK, LIME],
  [INK, RED, PAPER],
  [LIME, INK, PINK],
  [RED, INK, PAPER],
  [PAPER, INK, PINK],
  [INK, LIME, PINK],
] as const;

const SHAPES = ['flower', 'burst', 'arch', 'blob', 'rings'] as const;
type Shape = (typeof SHAPES)[number];

const FLOWER =
  'M200.0,214.0 C156.3,147.5 160.1,47.0 200.0,50.0 C239.9,47.0 243.7,147.5 200.0,214.0 Z M189.1,208.8 C207.1,132.1 281.6,77.1 307.2,113.2 C337.1,145.7 267.9,207.1 189.1,208.8 Z M186.0,201.0 C251.6,154.9 356.1,151.2 355.6,189.1 C361.4,226.6 257.4,237.5 186.0,201.0 Z M191.0,189.3 C270.7,205.5 328.5,281.3 291.3,308.8 C257.7,340.7 193.2,270.6 191.0,189.3 Z M198.5,186.1 C251.3,248.1 258.0,349.8 215.9,351.2 C174.4,358.6 159.8,257.7 198.5,186.1 Z M210.4,190.6 C193.1,263.5 122.9,321.7 98.9,291.0 C70.9,264.0 136.2,200.2 210.4,190.6 Z M214.0,199.3 C147.4,252.3 41.4,253.5 42.2,208.3 C36.7,163.3 142.2,153.5 214.0,199.3 Z M208.6,211.0 C133.6,187.9 77.3,109.5 111.3,86.5 C141.8,59.0 204.3,132.7 208.6,211.0 Z';

function shape(kind: Shape, color: string): ReactNode {
  if (kind === 'flower') {
    return (
      <svg viewBox="30 30 340 340" width="100" height="100">
        <path d={FLOWER} fill={color} />
      </svg>
    );
  }
  if (kind === 'burst') {
    const points = Array.from({ length: 28 }, (_, i) => {
      const radius = i % 2 === 0 ? 50 : 33;
      const angle = (Math.PI * i) / 14;
      return `${(50 + radius * Math.cos(angle)).toFixed(1)},${(50 + radius * Math.sin(angle)).toFixed(1)}`;
    });
    return <polygon points={points.join(' ')} fill={color} />;
  }
  if (kind === 'arch') return <path d="M14 100V46a36 36 0 0 1 72 0v54z" fill={color} />;
  if (kind === 'blob') {
    return <path d="M50 4c20 0 40 12 44 32s-6 46-28 56S10 92 6 66 30 4 50 4z" fill={color} />;
  }
  return (
    <>
      <circle cx="50" cy="50" r="42" fill="none" stroke={color} strokeWidth="12" />
      <circle cx="50" cy="50" r="18" fill={color} />
    </>
  );
}

/** Стале число з рядка: та сама ідея щоразу малюється однаково. */
export function hashSeed(text: string): number {
  let hash = 7;
  for (const char of text) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) | 0;
  return Math.abs(hash);
}

/** Бризки спрею (як у прототипі) в координатах 100×100. */
export function splat(seed: number): ReactNode[] {
  let value = (seed + 11) % 2147483647 || 1;
  const random = () => (value = (value * 16807) % 2147483647) / 2147483647;
  const dots: ReactNode[] = [];
  const add = (x: number, y: number, r: number) =>
    dots.push(<circle key={dots.length} cx={x.toFixed(1)} cy={y.toFixed(1)} r={r.toFixed(1)} />);
  for (let i = 0; i < 5; i += 1) {
    add(50 + (random() - 0.5) * 16, 50 + (random() - 0.5) * 16, 12 + random() * 10);
  }
  for (let i = 0; i < 16; i += 1) {
    const angle = random() * 6.283;
    const distance = 22 + random() * 26;
    add(50 + Math.cos(angle) * distance, 50 + Math.sin(angle) * distance, 1 + random() * 3.6);
  }
  return dots;
}

/** Обкладинка-постер: чистий SVG без inline-стилів (строгий CSP). */
export function Cover({
  palette,
  word,
  seed = word,
  height = 176,
  width = 360,
  wordSize = 78,
  className,
}: {
  palette: number;
  word: string;
  seed?: string;
  height?: number;
  /** Вужчий кадр і менше слово — для мініатюр. */
  width?: number;
  wordSize?: number;
  className?: string;
}) {
  const id = useId();
  const [background, ink, accent] = PALETTES.at(palette % PALETTES.length) ?? PALETTES[0];
  const hash = hashSeed(seed);
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      preserveAspectRatio="xMinYMax slice"
      className={className}
    >
      <defs>
        <pattern id={`${id}dots`} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.3" fill={ink} />
        </pattern>
        <linearGradient id={`${id}fade`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.65" stopColor="#000" />
        </linearGradient>
        <mask id={`${id}mask`}>
          <rect width={width} height={height} fill={`url(#${id}fade)`} />
        </mask>
      </defs>
      <rect width={width} height={height} fill={background} />
      <rect
        width={width}
        height={height}
        fill={`url(#${id}dots)`}
        mask={`url(#${id}mask)`}
        opacity="0.4"
      />
      <svg
        x={width - 160 - (hash % 30)}
        y={-24 + (hash % 20)}
        width="190"
        height="190"
        viewBox="0 0 100 100"
        overflow="visible"
      >
        <g transform={`rotate(${String(hash % 50)} 50 50)`}>
          {shape(SHAPES.at(palette % SHAPES.length) ?? 'flower', accent)}
        </g>
      </svg>
      <svg
        x={((8 + (hash % 40)) * width) / 100}
        y={(height * (6 + (hash % 25))) / 100}
        width="80"
        height="80"
        viewBox="0 0 100 100"
        fill={ink}
      >
        {splat(hash)}
      </svg>
      <text
        x="-4"
        y={height + 6}
        fill={ink}
        fontSize={wordSize}
        fontWeight="900"
        letterSpacing="-5"
        className="font-display uppercase"
      >
        {word}
      </text>
    </svg>
  );
}

/** Фото автора, а якщо його немає (чи ще обробляється) — намальований постер. */
export function IdeaCover({
  idea,
  height,
  width,
  className,
}: {
  idea: Pick<IdeaDto, 'cover' | 'coverPalette' | 'category'> & { id?: string };
  height?: number;
  width?: number;
  className?: string;
}) {
  const photo = idea.cover?.md ?? idea.cover?.thumb;
  const [failed, setFailed] = useState<string>();
  if (photo !== undefined && photo !== failed) {
    return (
      <img
        src={photo}
        alt=""
        loading="lazy"
        className={cn('object-cover', className)}
        onError={() => {
          setFailed(photo);
        }}
      />
    );
  }
  return (
    <Cover
      palette={idea.coverPalette}
      word={CATEGORY_LABELS[idea.category]}
      seed={idea.id ?? idea.category}
      {...(height === undefined ? {} : { height })}
      {...(width === undefined ? {} : { width })}
      {...(className === undefined ? {} : { className })}
    />
  );
}
