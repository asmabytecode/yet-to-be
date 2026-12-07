import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { communityApi } from '../features/community/api';
import { COMMUNITY_KEY, useRefreshCommunity } from '../features/community/hooks';
import { errorMessage } from '../shared/api/errors';
import { ago } from '../shared/lib/ago';
import { cn } from '../shared/lib/cn';
import { Spinner } from '../shared/ui/card';
import { BackButton } from '../shared/ui/decor';
import { Icon } from '../shared/ui/icons';
import { Empty } from '../shared/ui/zine';

const KINDS = {
  event: { color: 'bg-flame', icon: 'ticket' },
  help: { color: 'bg-lime', icon: 'hand' },
  interest: { color: 'bg-pink', icon: 'users' },
  system: { color: 'bg-paper', icon: 'spark' },
} as const;

/** Екран 19 «Сповіщення». */
export function NotificationsPage() {
  const { t } = useTranslation();
  const refresh = useRefreshCommunity();
  const query = useQuery({
    queryKey: [COMMUNITY_KEY, 'notifications'],
    queryFn: communityApi.notifications,
  });
  const read = useMutation({ mutationFn: communityApi.read, onSuccess: refresh });

  return (
    <div className="mx-auto max-w-2xl">
      <BackButton fallback="/ideas" className="mb-3" />
      <div className="relative pb-8">
        <h1 className="text-[clamp(30px,10vw,40px)] leading-[0.9] sm:text-5xl">
          {t('notifications.title')}
        </h1>
        <p className="font-hand text-pink absolute right-2 bottom-0 -rotate-6 text-[37px] leading-none font-bold">
          {t('notifications.tag')}
        </p>
      </div>
      {query.isPending ? <Spinner label={t('app.loading')} /> : null}
      {query.isError ? <p role="alert">{errorMessage(query.error)}</p> : null}
      {query.data?.items.length === 0 ? (
        <Empty title={t('notifications.emptyTitle')} text={t('notifications.emptyText')} />
      ) : null}
      <ul>
        {query.data?.items.map((notice) => {
          const body = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'text-ink border-ink grid h-[42px] w-[42px] shrink-0 -rotate-[4deg] place-items-center rounded-[10px] border-2',
                  KINDS[notice.kind].color,
                )}
              >
                <Icon name={KINDS[notice.kind].icon} size={20} />
              </span>
              <span>
                <span className="block text-sm break-words whitespace-pre-line">{notice.text}</span>
                <span className="text-paper/50 mt-1.5 flex items-center gap-2 font-mono text-[10px] uppercase">
                  {notice.read ? null : (
                    <span className="bg-pink h-[7px] w-[7px] rounded-full">
                      <span className="sr-only">{t('notifications.unread')}</span>
                    </span>
                  )}
                  {ago(notice.createdAt)}
                </span>
              </span>
            </>
          );
          const markRead = () => {
            if (!notice.read) read.mutate(notice.id);
          };
          return (
            <li key={notice.id} className="border-paper/20 border-b">
              {notice.link === null ? (
                <button
                  type="button"
                  className="flex w-full gap-3 py-3.5 text-left"
                  onClick={markRead}
                >
                  {body}
                </button>
              ) : (
                <Link to={notice.link} className="flex gap-3 py-3.5" onClick={markRead}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
