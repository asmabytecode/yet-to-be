import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type AdminOfferDto, RESOURCE_LABELS } from '@yet-to-be/shared';
import { Button, type Column, ConfirmDialog, DataTable, useToast } from '@yet-to-be/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { communityApi, communityKeys } from '../api/community-api';
import { Can } from '../app/access';
import { errorMessage } from '../shared-errors';
import { formatDateTime, useCursorList } from '../shared/lists';

/** Контакт відкривається окремим запитом (і записом у журналі) лише на вимогу. */
function Contact({ offer }: { offer: AdminOfferDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const reveal = useMutation({
    mutationFn: () => communityApi.offerContact(offer.id),
    onError: (failure) => {
      toast.error(errorMessage(failure));
    },
  });
  if (reveal.data) {
    return (
      <span className="break-all">
        {reveal.data.contactType}: {reveal.data.contact}
      </span>
    );
  }
  return (
    <Can permissions={['offers:read_contacts']}>
      <Button
        variant="secondary"
        disabled={reveal.isPending}
        onClick={() => {
          reveal.mutate();
        }}
      >
        {t('offers.reveal')}
      </Button>
    </Can>
  );
}

export function OffersPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [target, setTarget] = useState<AdminOfferDto | null>(null);
  const list = useCursorList(communityKeys.offers, communityApi.offers);
  const remove = useMutation({
    mutationFn: (id: string) => communityApi.removeOffer(id),
    onSuccess: () => {
      toast.success(t('common.deleted'));
      void client.invalidateQueries({ queryKey: communityKeys.offers });
    },
    onError: (failure) => {
      toast.error(errorMessage(failure));
    },
    onSettled: () => {
      setTarget(null);
    },
  });

  const columns: Column<AdminOfferDto>[] = [
    {
      key: 'idea',
      header: t('offers.columns.idea'),
      cell: (row) => (
        <Link className="font-medium text-indigo-700 underline" to={`/ideas/${row.ideaId}`}>
          {row.ideaTitle}
        </Link>
      ),
    },
    { key: 'helper', header: t('offers.columns.helper'), cell: (row) => row.helperName },
    {
      key: 'types',
      header: t('offers.columns.types'),
      cell: (row) => row.types.map((type) => RESOURCE_LABELS[type]).join(', '),
    },
    {
      key: 'message',
      header: t('offers.columns.message'),
      cell: (row) => <span className="break-words">{row.message}</span>,
    },
    {
      key: 'contact',
      header: t('offers.columns.contact'),
      cell: (row) => <Contact offer={row} />,
    },
    {
      key: 'created',
      header: t('offers.columns.created'),
      cell: (row) => formatDateTime(row.createdAt),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      cell: (row) => (
        <Can permissions={['ideas:moderate']}>
          <Button
            variant="danger"
            onClick={() => {
              setTarget(row);
            }}
          >
            {t('common.delete')}
          </Button>
        </Can>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t('offers.title')}</h1>
      <p className="text-sm text-slate-600">{t('offers.hint')}</p>
      <DataTable
        caption={t('offers.title')}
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
      <ConfirmDialog
        open={target !== null}
        title={t('offers.deleteTitle')}
        description={t('offers.deleteText', { name: target?.helperName ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        pending={remove.isPending}
        onCancel={() => {
          setTarget(null);
        }}
        onConfirm={() => {
          if (target) remove.mutate(target.id);
        }}
      />
    </div>
  );
}
