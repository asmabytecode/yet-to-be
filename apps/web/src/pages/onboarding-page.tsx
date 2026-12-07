import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../features/auth/use-session';
import { splat } from '../features/ideas/cover';
import { markOnboardingSeen } from '../features/onboarding/seen';
import { cn } from '../shared/lib/cn';
import { Sticker, TapeStrip } from '../shared/ui/decor';
import { Icon } from '../shared/ui/icons';
import { Mascot } from '../shared/ui/mascot';

/** Три екрани з прототипу: кольори, стрічки й наліпки поверх маскота. */
const STEPS = [
  {
    key: 'one',
    background: 'bg-pink',
    accent: 'text-lime',
    mascot: 'lime',
    tilt: '-rotate-6',
    tapes: [
      { text: 'YET TO BE', className: 'bg-lime top-10 -left-5 w-[220px] -rotate-12' },
      { text: 'ІДЕЯ #0042', className: 'bg-paper top-[300px] -right-8 w-[200px] rotate-[8deg]' },
    ],
    stickers: [{ text: '86 людей вже хочуть!', className: 'bg-lime top-[250px] left-6 -rotate-6' }],
  },
  {
    key: 'two',
    background: 'bg-lime',
    accent: 'text-pink',
    mascot: 'pink',
    tilt: 'rotate-2',
    tapes: [
      { text: 'ДОПОМОГА', className: 'bg-pink top-[60px] -right-6 w-[220px] rotate-[10deg]' },
      { text: 'МАЮ КОЛОНКУ', className: 'bg-paper top-[310px] -left-5 w-[190px] -rotate-[7deg]' },
    ],
    stickers: [
      { text: 'пущу в майстерню', className: 'bg-paper top-[240px] left-8 rotate-[5deg]' },
      { text: 'маю проєктор', className: 'bg-pink top-[200px] right-8 -rotate-[8deg]' },
    ],
  },
  {
    key: 'three',
    background: 'bg-flame',
    accent: 'text-paper',
    mascot: 'lime',
    tilt: 'rotate-[10deg]',
    tapes: [
      { text: 'АФІША', className: 'bg-lime top-[50px] -left-8 w-[200px] -rotate-[9deg]' },
      { text: '29.11 · 19:00', className: 'bg-pink top-[316px] -right-5 w-[200px] rotate-6' },
    ],
    stickers: [{ text: 'я піду!', className: 'bg-lime top-[240px] right-10 rotate-[7deg]' }],
  },
] as const;

/** Екрани 01–03: показуються гостю лише при першому візиті. */
export function OnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: user } = useSession();
  const [index, setIndex] = useState(0);
  const step = STEPS.at(index) ?? STEPS[0];

  const finish = () => {
    markOnboardingSeen();
    // Повторний перегляд із профілю повертає в профіль, перший візит — на реєстрацію.
    void navigate(user ? '/profile' : '/register', { replace: true });
  };

  return (
    <main className={cn('text-ink flex min-h-dvh flex-col overflow-hidden', step.background)}>
      <div className="relative mx-auto flex w-full max-w-[440px] flex-1 flex-col">
        <button
          type="button"
          onClick={finish}
          className="border-ink absolute top-3 right-[18px] z-20 h-[30px] rounded-full border-2 px-3 font-mono text-[11px] font-bold uppercase"
        >
          {t('onboarding.skip')}
        </button>
        <div
          aria-hidden="true"
          className="relative min-h-[min(350px,45dvh)] flex-1 overflow-hidden [@media(max-height:500px)]:hidden"
        >
          <svg
            viewBox="0 0 100 100"
            className="fill-ink absolute top-8 left-8 w-[300px] opacity-90"
          >
            {splat(index * 97 + 3)}
          </svg>
          <Mascot
            body={step.mascot}
            className={cn('absolute top-11 left-1/2 w-[210px] -translate-x-1/2', step.tilt)}
          />
          {step.tapes.map((tape) => (
            <TapeStrip
              key={tape.text}
              text={tape.text}
              className={cn('absolute', tape.className)}
            />
          ))}
          {step.stickers.map((sticker) => (
            <Sticker key={sticker.text} className={cn('absolute', sticker.className)}>
              {sticker.text}
            </Sticker>
          ))}
        </div>
        <div className="relative z-10 flex flex-col gap-4 px-[22px] pb-11 [@media(max-height:700px)]:gap-2.5 [@media(max-height:700px)]:pb-5 [@media(max-height:500px)]:pt-14">
          <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
            0{index + 1}/03
            {STEPS.map((item, dot) => (
              <i
                key={item.key}
                aria-hidden="true"
                className={cn('h-1', dot === index ? 'bg-ink w-10' : 'bg-ink/20 w-[22px]')}
              />
            ))}
          </p>
          <h1 className="text-[clamp(48px,16.4vw,64px)] leading-[0.85] tracking-[-0.06em]">
            {t(`onboarding.${step.key}.big`)}
            <span
              className={cn(
                'font-hand mt-0.5 mb-3 ml-3.5 block -rotate-[5deg] text-[clamp(44px,14.5vw,58px)] whitespace-nowrap leading-none font-bold tracking-normal [-webkit-text-stroke:1px_var(--color-ink)]',
                step.accent,
              )}
            >
              {t(`onboarding.${step.key}.tag`)}
            </span>
            <span className="block text-3xl leading-[0.95] tracking-[-0.02em]">
              {t(`onboarding.${step.key}.rest`)}
            </span>
          </h1>
          <p className="max-w-xs text-[15px] leading-normal">{t(`onboarding.${step.key}.text`)}</p>
          <button
            type="button"
            className="font-display bg-ink text-paper flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-sm font-black uppercase"
            onClick={() => {
              if (index < STEPS.length - 1) setIndex(index + 1);
              else finish();
            }}
          >
            {index < STEPS.length - 1 ? t('onboarding.next') : t('onboarding.start')}
            <Icon name="arrow" size={16} />
          </button>
        </div>
      </div>
    </main>
  );
}
