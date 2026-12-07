import { useTranslation } from 'react-i18next';
import { GoogleLogo } from '../../shared/ui/icons';
import { btnOutline } from '../../shared/ui/zine';

/** Повна навігація (не fetch): OAuth-редірект іде через браузер, cookies виставляє сервер. */
export function GoogleButton({ returnTo = '/', label }: { returnTo?: string; label?: string }) {
  const { t } = useTranslation();
  return (
    <a
      href={`/api/v1/auth/google?returnTo=${encodeURIComponent(returnTo)}`}
      className={`${btnOutline} w-full gap-2`}
    >
      <GoogleLogo />
      {label ?? t('auth.google')}
    </a>
  );
}
