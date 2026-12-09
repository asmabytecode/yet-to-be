import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Mascot } from '../../shared/ui/mascot';
import { Sheet } from '../../shared/ui/sheet';
import { btnOutline } from '../../shared/ui/zine';
import { forgetIntent, rememberIntent, type Intent } from '../auth/intent';
import { GoogleButton } from '../auth/google-button';

export function LoginSheet({
  onClose,
  intent,
  returnTo,
}: {
  onClose: () => void;
  intent?: Intent | undefined;
  returnTo?: string;
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const from = returnTo ?? pathname;
  const kind = intent?.kind;
  const id = intent?.id;
  useEffect(() => {
    if (kind !== undefined && id !== undefined) rememberIntent({ kind, id });
  }, [kind, id]);
  return (
    <Sheet
      title={t('ideas.loginTitle')}
      art={<Mascot mood="cheeky" className="mb-1.5 w-[130px]" />}
      onClose={() => {
        forgetIntent();
        onClose();
      }}
    >
      <p className="mb-[18px] text-center text-sm leading-normal">{t('ideas.loginText')}</p>
      <div className="flex flex-col gap-2.5">
        <GoogleButton returnTo={from} />
        <Link to="/login" state={{ from }} className={`${btnOutline} w-full`}>
          {t('ideas.loginEmail')}
        </Link>
      </div>
    </Sheet>
  );
}
