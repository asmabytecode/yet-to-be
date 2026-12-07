import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useLogout } from '../features/auth/use-logout';
import { useIsTeamMember, useSession } from '../features/auth/use-session';
import { AppRows } from '../features/profile/app-rows';
import { ZineBadge } from '../features/profile/zine-badge';
import { Spinner } from '../shared/ui/card';
import { Icon } from '../shared/ui/icons';
import { Mascot } from '../shared/ui/mascot';
import { btnLime } from '../shared/ui/zine';

const ROW =
  'border-paper/20 flex w-full items-center border-b py-3 text-left text-[15px] font-medium';

export function ProfilePage() {
  const { t } = useTranslation();
  const { data: user } = useSession();
  const { data: member } = useIsTeamMember(user?.id);
  const logout = useLogout();
  if (user === undefined) return <Spinner label={t('app.loading')} />;
  if (user === null) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 pt-14 text-center">
        <Mascot body="lime" className="w-[130px]" />
        <h1 className="text-3xl">{t('profile.guestTitle')}</h1>
        <p className="text-paper/60 text-sm">{t('profile.guestText')}</p>
        <Link to="/login" state={{ from: '/profile' }} className={`${btnLime} gap-2`}>
          {t('nav.login')}
          <Icon name="arrow" size={16} />
        </Link>
        <div className="mt-4 w-full">
          <AppRows />
        </div>
      </div>
    );
  }

  return (
    <>
      <h1 className="sr-only">{t('profile.title')}</h1>
      <ZineBadge user={user}>
        <AppRows />
        {member === true ? (
          <a href="/admin/" className={ROW}>
            {t('nav.admin')}
          </a>
        ) : null}
        {/* На комп'ютері вихід є у верхньому меню. */}
        <div className="md:hidden">
          <button type="button" className={`${ROW} text-pink`} onClick={logout.ask}>
            {t('badge.logout')}
          </button>
        </div>
      </ZineBadge>
      {logout.sheet}
    </>
  );
}
