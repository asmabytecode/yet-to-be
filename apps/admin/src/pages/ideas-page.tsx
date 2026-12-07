import {
  ADMIN_IDEA_FILTERS,
  type AdminIdeaDto,
  CATEGORY_LABELS,
  IDEA_STATUS_LABELS,
} from '@yet-to-be/shared';
import { Badge, type Column, DataTable, Field, SelectField } from '@yet-to-be/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { communityApi, communityKeys } from '../api/community-api';
import { errorMessage } from '../shared-errors';
import { formatDateTime, useCursorList, useUrlFilters } from '../shared/lists';

export function IdeaBadges({ idea }: { idea: AdminIdeaDto }) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-wrap gap-1">
      {idea.hiddenReason === null ? null : <Badge tone="danger">{t('ideas.hiddenBadge')}</Badge>}
      {idea.openReports === 0 ? null : (
        <Badge tone="danger">{t('ideas.reportsBadge', { count: idea.openReports })}</Badge>
      )}
      <Badge tone="success">{IDEA_STATUS_LABELS[idea.status]}</Badge>
    </span>
  );
}

export function IdeasPage() {
  const { t } = useTranslation();
  const { values, set } = useUrlFilters(['filter', 'q'] as const);
  const params = { filter: values.filter, q: values.q, limit: 25 };
  const list = useCursorList(communityKeys.ideas(params), (cursor) =>
    communityApi.ideas({ ...params, cursor }),
  );

  const columns: Column<AdminIdeaDto>[] = [
    {
      key: 'title',
      header: t('ideas.columns.title'),
      cell: (row) => (
        <Link className="font-medium text-indigo-700 underline" to={`/ideas/${row.id}`}>
          {row.title}
        </Link>
      ),
    },
    { key: 'author', header: t('ideas.columns.author'), cell: (row) => row.authorName },
    {
      key: 'category',
      header: t('ideas.columns.category'),
      cell: (row) => `${CATEGORY_LABELS[row.category]} · ${row.city.name}`,
    },
    { key: 'state', header: t('ideas.columns.state'), cell: (row) => <IdeaBadges idea={row} /> },
    { key: 'want', header: t('ideas.columns.interest'), cell: (row) => row.interestCount },
    {
      key: 'created',
      header: t('ideas.columns.created'),
      cell: (row) => formatDateTime(row.createdAt),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t('ideas.title')}</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t('ideas.search')}
          type="search"
          maxLength={100}
          defaultValue={values.q}
          onBlur={(event) => {
            set('q', event.target.value.trim());
          }}
        />
        <SelectField
          label={t('common.filter')}
          value={values.filter}
          onChange={(event) => {
            set('filter', event.target.value);
          }}
        >
          {ADMIN_IDEA_FILTERS.map((filter) => (
            <option key={filter} value={filter === 'all' ? '' : filter}>
              {t(`ideas.filters.${filter}`)}
            </option>
          ))}
        </SelectField>
      </div>
      <DataTable
        caption={t('ideas.title')}
        columns={columns}
        rows={list.items}
        rowKey={(row) => row.id}
        emptyText={list.isError ? errorMessage(list.error) : t('common.empty')}
        hasMore={list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onLoadMore={() => {
          void list.fetchNextPage();
        }}
        loadMoreLabel={t('common.loadMore')}
      />
    </div>
  );
}
