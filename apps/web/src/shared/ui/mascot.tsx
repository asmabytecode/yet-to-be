/** Маскот із прототипу: квітка з очима, усмішкою й руками в рукавичках. SVG без inline-стилів. */
const FILLED =
  'M200.0,214.0 C156.3,147.5 160.1,47.0 200.0,50.0 C239.9,47.0 243.7,147.5 200.0,214.0 Z M186.0,201.0 C251.6,154.9 356.1,151.2 355.6,189.1 C361.4,226.6 257.4,237.5 186.0,201.0 Z M191.0,189.3 C270.7,205.5 328.5,281.3 291.3,308.8 C257.7,340.7 193.2,270.6 191.0,189.3 Z M198.5,186.1 C251.3,248.1 258.0,349.8 215.9,351.2 C174.4,358.6 159.8,257.7 198.5,186.1 Z M210.4,190.6 C193.1,263.5 122.9,321.7 98.9,291.0 C70.9,264.0 136.2,200.2 210.4,190.6 Z M214.0,199.3 C147.4,252.3 41.4,253.5 42.2,208.3 C36.7,163.3 142.2,153.5 214.0,199.3 Z M208.6,211.0 C133.6,187.9 77.3,109.5 111.3,86.5 C141.8,59.0 204.3,132.7 208.6,211.0 Z';
const OPEN =
  'M189.1,208.8 C207.1,132.1 281.6,77.1 307.2,113.2 C337.1,145.7 267.9,207.1 189.1,208.8 Z';
const ALL =
  'M200.0,214.0 C156.3,147.5 160.1,47.0 200.0,50.0 C239.9,47.0 243.7,147.5 200.0,214.0 Z M189.1,208.8 C207.1,132.1 281.6,77.1 307.2,113.2 C337.1,145.7 267.9,207.1 189.1,208.8 Z M186.0,201.0 C251.6,154.9 356.1,151.2 355.6,189.1 C361.4,226.6 257.4,237.5 186.0,201.0 Z M191.0,189.3 C270.7,205.5 328.5,281.3 291.3,308.8 C257.7,340.7 193.2,270.6 191.0,189.3 Z M198.5,186.1 C251.3,248.1 258.0,349.8 215.9,351.2 C174.4,358.6 159.8,257.7 198.5,186.1 Z M210.4,190.6 C193.1,263.5 122.9,321.7 98.9,291.0 C70.9,264.0 136.2,200.2 210.4,190.6 Z M214.0,199.3 C147.4,252.3 41.4,253.5 42.2,208.3 C36.7,163.3 142.2,153.5 214.0,199.3 Z M208.6,211.0 C133.6,187.9 77.3,109.5 111.3,86.5 C141.8,59.0 204.3,132.7 208.6,211.0 Z';

export function Mascot({
  body,
  className,
  plain,
}: {
  body: 'lime' | 'pink';
  className?: string;
  /** Лише квітка: без очей, усмішки й рук. */
  plain?: boolean;
}) {
  const fill = body === 'lime' ? 'fill-lime' : 'fill-pink';
  if (plain) {
    return (
      <svg aria-hidden="true" viewBox="30 40 340 330" className={className}>
        <path d={ALL} className="fill-ink" transform="translate(10 12)" />
        <path d={ALL} className={`stroke-ink ${fill}`} strokeWidth="6" />
        {/* Повторна заливка ховає перетин контурів пелюсток у центрі. */}
        <path d={ALL} className={fill} />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="-40 20 480 380" className={className}>
      <g className="stroke-ink" fill="none" strokeWidth="12" strokeLinecap="round">
        <path d="M78 236C24 246 2 300 30 336" />
        <path d="M322 196C386 168 398 112 376 78" />
      </g>
      <g fill="#fff" className="stroke-ink" strokeWidth="6">
        <circle cx="30" cy="344" r="24" />
        <ellipse cx="6" cy="332" rx="10" ry="14" />
        <circle cx="376" cy="66" r="24" />
        <ellipse cx="398" cy="78" rx="10" ry="14" />
      </g>
      <path d={ALL} className="fill-ink" transform="translate(10 12)" />
      <path
        d={FILLED}
        className={`stroke-ink ${body === 'lime' ? 'fill-lime' : 'fill-pink'}`}
        strokeWidth="6"
      />
      <path
        d={OPEN}
        fill="none"
        className="stroke-ink"
        strokeWidth="6"
        strokeDasharray="14 10"
        strokeLinecap="round"
      />
      <g fill="#fff" className="stroke-ink" strokeWidth="7">
        <circle cx="168" cy="188" r="26" />
        <circle cx="234" cy="184" r="26" />
      </g>
      <circle cx="174" cy="194" r="11" className="fill-ink" />
      <circle cx="240" cy="190" r="11" className="fill-ink" />
      <path
        d="M158 238Q202 286 250 234"
        className="fill-ink stroke-ink"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <path d="M186 258Q204 280 222 256" className="fill-flame" />
    </svg>
  );
}
