import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, ConfirmDialog, useToast } from '@yet-to-be/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminApi } from '../../api/admin-api';
import { Can } from '../../app/access';
import { errorMessage } from '../../shared-errors';
import { formatDateTime } from '../../shared/lists';

/** Модерація коментарів: команда бачить і прибирає будь-який. */
export function CommentsCard({ eventId }: { eventId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [target, setTarget] = useState<string | null>(null);
  const key = ['comments', eventId];
  // shortcut: показуємо 100 найновіших; коли коментарів стане більше — додати «ще».
  const query = useQuery({ queryKey: key, queryFn: () => adminApi.events.comments(eventId) });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.events.removeComment(eventId, id),
    onSuccess: () => {
      toast.success(t('common.deleted'));
      void client.invalidateQueries({ queryKey: key });
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
    onSettled: () => {
      setTarget(null);
    },
  });
  const items = query.data?.items ?? [];

  return (
    <Card>
      <section aria-label={t('events.comments')} className="space-y-3">
        <h2 className="text-lg font-semibold">{t('events.comments')}</h2>
        {query.isError ? <p role="alert">{errorMessage(query.error)}</p> : null}
        {query.isSuccess && items.length === 0 ? (
          <p className="text-sm text-slate-600">{t('common.empty')}</p>
        ) : null}
        <ul className="divide-y divide-slate-200">
          {items.map((comment) => (
            <li key={comment.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0 text-sm">
                <p className="text-slate-500">
                  {comment.authorName} · {formatDateTime(comment.createdAt)}
                </p>
                <p className="break-words whitespace-pre-wrap">{comment.body}</p>
              </div>
              <Can permissions={['events:write']}>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setTarget(comment.id);
                  }}
                >
                  {t('common.delete')}
                </Button>
              </Can>
            </li>
          ))}
        </ul>
      </section>
      <ConfirmDialog
        open={target !== null}
        title={t('events.commentDeleteTitle')}
        description={t('events.commentDeleteText')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        pending={remove.isPending}
        onCancel={() => {
          setTarget(null);
        }}
        onConfirm={() => {
          if (target !== null) remove.mutate(target);
        }}
      />
    </Card>
  );
}
