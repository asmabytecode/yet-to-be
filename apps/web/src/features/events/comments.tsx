import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { COMMENT_MAX_LENGTH, type CommentDto, type ListResponse } from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { request } from '../../shared/api/http';
import { Section } from '../../shared/ui/decor';
import { useToast } from '../../shared/ui/toast';
import { btnLime, btnOutline } from '../../shared/ui/zine';
import { useSession } from '../auth/use-session';
import { LoginSheet } from '../ideas/login-sheet';

const path = (eventId: string) => `/events/${encodeURIComponent(eventId)}/comments`;

const WHEN = new Intl.DateTimeFormat('uk-UA', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});

/** Коментарі під подією: читають усі, пише залогінений, видалити можна свій. */
export function Comments({ eventId }: { eventId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const { data: user } = useSession();
  const [text, setText] = useState('');
  const [askLogin, setAskLogin] = useState(false);
  const key = ['comments', eventId];
  const list = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) =>
      request<ListResponse<CommentDto>>(
        `${path(eventId)}?limit=20${pageParam === '' ? '' : `&cursor=${encodeURIComponent(pageParam)}`}`,
        { onUnauthorized: 'ignore' },
      ),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const onError = (error: unknown) => {
    toast.error(errorMessage(error));
  };
  const send = useMutation({
    mutationFn: (body: string) =>
      request<CommentDto>(path(eventId), { method: 'POST', body: { body } }),
    onSuccess: async () => {
      setText('');
      await refresh();
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      request<undefined>(`${path(eventId)}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: refresh,
    onError,
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section aria-label={t('comments.title')}>
      <Section>{t('comments.title')}</Section>
      {user ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            const body = text.trim();
            if (body !== '' && !send.isPending) send.mutate(body);
          }}
        >
          <textarea
            aria-label={t('comments.label')}
            placeholder={t('comments.placeholder')}
            value={text}
            maxLength={COMMENT_MAX_LENGTH}
            rows={3}
            onChange={(event) => {
              setText(event.target.value);
            }}
            className="border-paper/20 text-paper w-full rounded-[14px] border-[1.5px] bg-transparent p-3 text-sm"
          />
          <button
            type="submit"
            disabled={text.trim() === '' || send.isPending}
            className={`${btnLime} disabled:opacity-50`}
          >
            {t('comments.send')}
          </button>
        </form>
      ) : (
        <button
          type="button"
          className={`${btnOutline} w-full`}
          onClick={() => {
            setAskLogin(true);
          }}
        >
          {t('comments.login')}
        </button>
      )}
      {list.isError ? <p role="alert">{errorMessage(list.error)}</p> : null}
      {list.isSuccess && items.length === 0 ? (
        <p className="text-paper/50 mt-3 text-sm">{t('comments.empty')}</p>
      ) : null}
      <ul className="mt-3 space-y-2">
        {items.map((comment) => (
          <li key={comment.id} className="bg-paper text-ink rounded-[14px] px-3.5 py-3">
            <p className="flex flex-wrap items-baseline gap-x-2 font-mono text-[10px] uppercase">
              <b>{comment.authorName}</b>
              <span className="text-ink/60">{WHEN.format(new Date(comment.createdAt))}</span>
            </p>
            {/* Звичайний текст: React екранує його, розмітка не виконується. */}
            <p className="mt-1 text-sm break-words whitespace-pre-wrap">{comment.body}</p>
            {user && user.handle !== '' && user.handle === comment.authorHandle ? (
              <button
                type="button"
                className="mt-1 font-mono text-[10px] font-bold uppercase underline"
                aria-label={t('comments.deleteOf', { text: comment.body.slice(0, 40) })}
                disabled={remove.isPending}
                onClick={() => {
                  remove.mutate(comment.id);
                }}
              >
                {t('comments.delete')}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {list.hasNextPage ? (
        <button
          type="button"
          className={`${btnOutline} mt-3 w-full`}
          disabled={list.isFetchingNextPage}
          onClick={() => {
            void list.fetchNextPage();
          }}
        >
          {t('comments.more')}
        </button>
      ) : null}
      {askLogin ? (
        <LoginSheet
          onClose={() => {
            setAskLogin(false);
          }}
        />
      ) : null}
    </section>
  );
}
