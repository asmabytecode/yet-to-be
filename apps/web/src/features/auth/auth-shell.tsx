import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { TapeStrip } from '../../shared/ui/decor';
import { Icon } from '../../shared/ui/icons';
import { Mascot } from '../../shared/ui/mascot';
import { useToast } from '../../shared/ui/toast';
import { segment } from '../../shared/ui/zine';

/** Оболонка екранів 04 «Реєстрація» та 05 «Вхід». */
export function AuthShell({
  title,
  tag,
  children,
}: {
  title: string;
  tag: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  // Стан (звідки прийшли) переносимо між вкладками, щоб повернутися туди після входу.
  const state = useLocation().state as { from?: string } | null;
  return (
    <main className="mx-auto max-w-sm overflow-x-clip px-4 pt-1 pb-10">
      <div className="relative mb-6 h-[170px]">
        <Link to="/ideas" aria-label={t('app.name')} className="absolute top-2 -left-8 w-[200px]">
          <TapeStrip text={t('app.name')} className="bg-lime pointer-events-auto -rotate-6" />
        </Link>
        <h1 className="absolute top-11 left-0 text-[clamp(46px,16vw,66px)] leading-[0.9]">
          {title}
        </h1>
        <p className="font-hand text-pink absolute top-[104px] left-[min(6rem,22vw)] -rotate-6 text-[clamp(40px,14vw,56px)] leading-none font-bold whitespace-nowrap">
          {tag}
        </p>
        <Mascot
          plain
          body="lime"
          className="absolute top-5 -right-1.5 w-[clamp(64px,22vw,92px)] rotate-[10deg] max-[359px]:top-0"
        />
      </div>
      <nav aria-label={t('auth.modes')} className="mb-[18px] grid grid-cols-2 gap-2">
        <NavLink to="/register" state={state} className={({ isActive }) => segment(isActive)}>
          {t('auth.registerTitle')}
        </NavLink>
        <NavLink to="/login" state={state} className={({ isActive }) => segment(isActive)}>
          {t('auth.loginTitle')}
        </NavLink>
      </nav>
      {children}
      <Link
        to="/ideas"
        onClick={() => {
          toast.success(t('auth.guestToast'));
        }}
        className="text-lime mt-5 flex items-center justify-center gap-2 font-mono text-[11px] font-bold uppercase"
      >
        <Icon name="eye" size={16} />
        {t('auth.guest')}
      </Link>
    </main>
  );
}
