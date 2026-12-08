import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Sheet } from '../../shared/ui/sheet';
import { disablePush } from '../../shared/lib/push';
import { useToast } from '../../shared/ui/toast';
import { btnLime, btnOutline } from '../../shared/ui/zine';
import { clearDraft } from '../ideas/draft-store';
import { authApi } from './api';
import { useEndSession } from './use-session';

/** Вихід із підтвердженням «Точно вийти?»; після нього — стрічка ідей у гостьовому режимі. */
export function useLogout() {
  const { t } = useTranslation();
  const endSession = useEndSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  const logout = useMutation({
    // Спершу відписати пристрій, поки сесія ще є; збій не заважає виходу.
    mutationFn: async () => {
      await disablePush().catch(() => undefined);
      await authApi.logout();
    },
    // Навіть якщо сервер недоступний, локально сесію закінчуємо: cookie все одно протухне.
    onSettled: () => {
      close();
      endSession();
      clearDraft();
      toast.success(t('nav.loggedOut'));
      void navigate('/ideas', { replace: true });
    },
  });

  return {
    ask: () => {
      setOpen(true);
    },
    sheet: open ? (
      <Sheet title={t('nav.logoutTitle')} onClose={close}>
        <div className="grid gap-2.5">
          <button
            type="button"
            className={btnLime}
            disabled={logout.isPending}
            onClick={() => {
              logout.mutate();
            }}
          >
            {t('nav.logoutConfirm')}
          </button>
          <button type="button" className={`${btnOutline} text-ink border-ink`} onClick={close}>
            {t('nav.stay')}
          </button>
        </div>
      </Sheet>
    ) : null,
  };
}
