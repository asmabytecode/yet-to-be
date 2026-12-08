import { useEffect, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useLogout } from '../features/auth/use-logout';
import { useIsTeamMember, useSession } from '../features/auth/use-session';
import { LoginSheet } from '../features/ideas/login-sheet';
import { cn } from '../shared/lib/cn';
import { syncPush } from '../shared/lib/push';
import { Button } from '../shared/ui/button';
import { NavIcon, type NavIconName } from './nav-icon';

const sideLink =
  'rounded-full px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider hover:text-lime';

/** Пункт головного меню: на телефоні — іконка з підписом, на комп'ютері — пігулка. */
function MainLink({
  to,
  icon,
  label,
  active,
  onClick,
}: {
  to: string;
  icon: NavIconName;
  label: string;
  active?: boolean;
  onClick?: (event: MouseEvent) => void;
}) {
  return (
    <li>
      <NavLink
        to={to}
        onClick={onClick}
        className={({ isActive }) =>
          cn(
            'flex flex-col items-center gap-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider md:flex-row md:px-4 md:py-2 md:text-xs',
            (active ?? isActive) ? 'text-ink md:bg-lime' : 'text-ink/60 md:text-paper/70',
          )
        }
      >
        {({ isActive }) => (
          <>
            <span
              className={cn(
                'grid h-7 w-11 place-items-center rounded-full md:hidden',
                (active ?? isActive) && icon !== 'create' && 'bg-ink text-lime',
                // «Створити» за макетом — лаймова наліпка.
                icon === 'create' && 'border-ink -rotate-6 rounded-lg border-2',
                icon === 'create' &&
                  ((active ?? isActive) ? 'bg-ink text-lime' : 'bg-lime text-ink'),
              )}
            >
              <NavIcon name={icon} />
            </span>
            {label}
          </>
        )}
      </NavLink>
    </li>
  );
}

export function AppLayout() {
  const { t } = useTranslation();
  const { data: user } = useSession();
  const { data: member } = useIsTeamMember(user?.id);
  const { pathname } = useLocation();
  const [askLogin, setAskLogin] = useState(false);
  // «Огляд» повертає на ту вкладку (Ідеї чи Афіша), що була відкрита останньою.
  const [explore, setExplore] = useState('/ideas');
  if ((pathname === '/ideas' || pathname === '/events') && pathname !== explore) {
    setExplore(pathname);
  }
  // На сторінках ідеї та події меню внизу замінює панель дій.
  const detail = /^\/(ideas|events)\/./.test(pathname);

  const logout = useLogout();

  const userId = user?.id;
  useEffect(() => {
    if (userId !== undefined) void syncPush(userId).catch(() => undefined);
  }, [userId]);

  return (
    <div className="min-h-screen overflow-x-clip pb-28 md:pb-0">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded focus:bg-white focus:p-2"
      >
        {t('app.skipToContent')}
      </a>
      {/* На телефоні шапки немає: макет починається одразу з екрана. */}
      <header className="md:border-paper/20 md:border-b">
        <div className="mx-auto max-w-5xl md:flex md:flex-wrap md:items-center md:justify-between md:gap-3 md:px-4 md:py-3">
          <Link
            to="/"
            className="font-display hidden text-xl font-black tracking-tighter uppercase md:block"
          >
            {t('app.name')}
          </Link>
          {/* Одна навігація на обидва розміри: головні пункти на телефоні закріплені знизу. */}
          <nav aria-label={t('nav.main')} className="contents">
            <ul
              className={cn(
                'bg-paper ring-ink fixed inset-x-3.5 bottom-6 z-40 grid h-16 auto-cols-fr grid-flow-col items-center rounded-[22px] px-1.5 shadow-2xl ring-2 md:static md:flex md:h-auto md:gap-1 md:bg-transparent md:p-0 md:shadow-none md:ring-0',
                detail && 'max-md:hidden',
              )}
            >
              <MainLink
                to={explore}
                icon="explore"
                label={t('nav.explore')}
                active={pathname.startsWith('/ideas') || pathname.startsWith('/events')}
              />
              <MainLink
                to="/create"
                icon="create"
                label={t('nav.create')}
                onClick={(event) => {
                  // Гість бачить шторку «Увійди», а не окрему сторінку входу.
                  if (user !== null) return;
                  event.preventDefault();
                  setAskLogin(true);
                }}
              />
              <MainLink to="/my" icon="my" label={t('nav.my')} />
              <MainLink to="/profile" icon="profile" label={t('nav.profile')} />
            </ul>
            <div className="hidden items-center gap-2 md:ml-auto md:flex lg:ml-0">
              {user ? (
                <>
                  {/* px: рукописні літери виступають за свою ширину, і truncate їх зрізав. */}
                  <span
                    className="font-hand max-w-32 truncate px-1.5 text-xl lg:max-w-60"
                    title={t('nav.signedInAs')}
                  >
                    {user.displayName}
                  </span>
                  {member === true ? (
                    // Адмінка — окремий застосунок під /admin/, тож звичайне посилання, не NavLink.
                    <a href="/admin/" className={sideLink}>
                      {t('nav.admin')}
                    </a>
                  ) : null}
                  <Button variant="secondary" onClick={logout.ask}>
                    {t('nav.logout')}
                  </Button>
                </>
              ) : (
                <NavLink to="/login" className={cn(sideLink, 'bg-lime text-ink hover:text-ink')}>
                  {t('nav.login')}
                </NavLink>
              )}
            </div>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl space-y-6 px-4 pt-3 pb-8 md:py-8">
        {/* Ключ за шляхом: кожен новий екран виїжджає з анімацією. */}
        <div key={pathname} className="screen-in space-y-6">
          <Outlet />
        </div>
      </main>
      {logout.sheet}
      {askLogin ? (
        <LoginSheet
          returnTo="/create"
          onClose={() => {
            setAskLogin(false);
          }}
        />
      ) : null}
    </div>
  );
}
