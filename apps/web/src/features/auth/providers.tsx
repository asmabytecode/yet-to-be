import { safeReturnTo } from '@yet-to-be/shared';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { GoogleButton } from './google-button';

/** «— або —» і вхід через Google під обома формами. */
export function Providers() {
  const { t } = useTranslation();
  const returnTo = safeReturnTo((useLocation().state as { from?: string } | null)?.from);
  return (
    <>
      <p className="text-paper/50 py-1 text-center font-mono text-[10.5px] uppercase">
        — {t('auth.or')} —
      </p>
      <div className="flex flex-col gap-2.5">
        <GoogleButton returnTo={returnTo} />
      </div>
    </>
  );
}
