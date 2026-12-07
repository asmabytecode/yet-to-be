import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { Sheet } from '../../shared/ui/sheet';
import { useToast } from '../../shared/ui/toast';
import { communityApi } from '../community/api';

/** Скарга на ідею: потрапляє до модераторів в адмінці. */
export function ReportSheet({ ideaId, onClose }: { ideaId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: () => communityApi.report(ideaId, reason),
    onSuccess: () => {
      toast.success(t('report.sent'));
      onClose();
    },
    onError: (failure) => {
      setError(errorMessage(failure));
    },
  });

  return (
    <Sheet title={t('report.title')} onClose={onClose}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (reason.trim().length < 3) setError(t('report.needReason'));
          else send.mutate();
        }}
      >
        <label className="block text-[11px] font-bold">
          {t('report.reason')}
          <textarea
            rows={4}
            maxLength={500}
            className="border-ink mt-1 block w-full rounded-xl border-2 bg-transparent px-3 py-2 font-sans normal-case"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
            }}
          />
        </label>
        {error === null ? null : (
          <p role="alert" className="text-flame font-mono text-xs font-bold uppercase">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={send.isPending}
          className="font-display bg-ink text-paper h-12 w-full rounded-full font-black uppercase"
        >
          {t('report.send')}
        </button>
      </form>
    </Sheet>
  );
}
