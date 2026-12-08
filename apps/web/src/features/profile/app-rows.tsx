import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { copyText } from '../../shared/lib/share';
import { useToast } from '../../shared/ui/toast';
import { PushRow } from './push-row';

const ROW =
  'border-paper/20 flex w-full items-center border-b py-3 text-left text-[15px] font-medium';
const ARROW = 'text-paper/50 ml-auto font-mono text-[10.5px]';

/** «Поділитися застосунком» і «Онбординг знову»: колишнє меню «⋯», перенесене в профіль. */
export function AppRows() {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <>
      <PushRow className={ROW} hintClassName={ARROW} />
      <button
        type="button"
        className={ROW}
        onClick={() => {
          void copyText(window.location.origin).then((copied) => {
            if (copied) toast.success(t('app.linkCopied'));
            else toast.error(t('app.copyFailed'));
          });
        }}
      >
        {t('badge.shareApp')}
        <span aria-hidden="true" className={ARROW}>
          →
        </span>
      </button>
      <Link to="/onboarding" className={ROW}>
        {t('badge.onboarding')}
        <span aria-hidden="true" className={ARROW}>
          →
        </span>
      </Link>
    </>
  );
}
