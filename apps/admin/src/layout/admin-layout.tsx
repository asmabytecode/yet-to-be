import { cn } from '@yet-to-be/ui';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { useAdminSession, useCan } from '../app/access';
import { SECTIONS } from '../app/registry';

export function AdminLayout() {
  const { t } = useTranslation();
  const session = useAdminSession();
  const can = useCan();
  const sections = SECTIONS.filter((section) => can(...section.permissions));

  return (
    <div className="min-h-screen md:grid md:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="border-b border-slate-200 bg-white p-4 md:border-r md:border-b-0">
        <p className="font-display text-lime mb-2 text-base font-black uppercase md:mb-6">
          {t('app.title')}
        </p>
        <nav aria-label={t('app.title')}>
          <ul className="-mx-1 flex gap-1 overflow-x-auto p-1 md:mx-0 md:block md:space-y-1 md:p-0">
            {sections.map((section) => (
              <li key={section.path}>
                <NavLink
                  to={section.path}
                  end={section.path === '/'}
                  className={({ isActive }) =>
                    cn(
                      'block rounded-xl px-3 py-2 font-mono text-xs font-bold tracking-wide whitespace-nowrap uppercase',
                      isActive ? 'bg-lime text-ink' : 'text-slate-700 hover:bg-slate-100',
                    )
                  }
                >
                  {t(`nav.${section.label}`)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 md:px-6 py-3 text-sm">
          <span>
            {t('app.signedInAs')} <strong>{session.data?.user.displayName}</strong>
          </span>
          <a className="text-indigo-700 underline" href="/">
            {t('app.toSite')}
          </a>
        </header>
        <main className="space-y-6 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
