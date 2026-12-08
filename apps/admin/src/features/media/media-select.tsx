import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cn, FormError, readPreview, resizeImage } from '@yet-to-be/ui';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminApi, keys } from '../../api/admin-api';
import { Can } from '../../app/access';
import { errorMessage } from '../../shared-errors';

/**
 * Вибір готового зображення з медіатеки (посилатися можна лише на ready-файли): велике прев'ю
 * вибраного фото та мініатюри для вибору.
 */
export function MediaSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const { t } = useTranslation();
  const params = { status: 'ready', limit: 100 };
  const media = useQuery({
    queryKey: keys.media(params),
    queryFn: () => adminApi.media.list(params),
  });
  const items = media.data?.items ?? [];
  const inputId = useId();
  const client = useQueryClient();
  // Нове фото одразу стає вибраним: не треба ходити в медіатеку й шукати його за номером.
  const [local, setLocal] = useState<string>();
  const upload = useMutation({
    mutationFn: async (file: File) => {
      setLocal(await readPreview(file));
      let asset = await adminApi.media.upload(await resizeImage(file));
      // Сервер перевіряє й перекодовує фото у фоні: чекаємо, але не довше хвилини.
      for (let attempt = 0; asset.status === 'processing' && attempt < 60; attempt += 1) {
        await new Promise((done) => setTimeout(done, 1000));
        asset = await adminApi.media.get(asset.id);
      }
      return asset;
    },
    onSuccess: async (asset) => {
      await client.invalidateQueries({ queryKey: ['media'] });
      if (asset.status === 'ready') onChange(asset.id);
    },
    onSettled: () => {
      setLocal(undefined);
    },
  });
  const selected = items.find((item) => item.id === value);
  // Поки сервер перевіряє нове фото, показуємо його з комп'ютера.
  const preview = local ?? selected?.variants?.md ?? selected?.variants?.thumb;
  const option = (checked: boolean) =>
    cn(
      'has-focus-visible:outline-lime relative flex h-16 w-24 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 text-center text-xs has-focus-visible:outline-2',
      checked ? 'border-indigo-600' : 'border-slate-200',
    );
  const choice = (id: string | null, name: string, content: ReactNode) => (
    <label key={id ?? 'none'} className={option(value === id)}>
      <input
        type="radio"
        name={inputId}
        className="sr-only"
        aria-label={name}
        checked={value === id}
        onChange={() => {
          onChange(id);
        }}
      />
      {content}
    </label>
  );
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-1 font-mono text-sm font-medium tracking-wider text-slate-800 uppercase">
        {label}
      </legend>
      {preview === undefined ? null : (
        <img
          src={preview}
          alt={t('events.coverPreview')}
          className="h-64 w-full rounded-xl object-cover"
        />
      )}
      {upload.isPending ? (
        <p role="status" className="text-sm text-slate-600">
          {t('events.uploading')}
        </p>
      ) : null}
      <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto p-1">
        {choice(null, t('events.noCover'), t('events.noCover'))}
        {items.map((item, index) =>
          choice(
            item.id,
            t('events.choosePhoto', { number: index + 1 }),
            <img src={item.variants?.thumb} alt="" className="h-full w-full object-cover" />,
          ),
        )}
      </div>
      <Can permissions={['media:write']}>
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-800">
          {t('media.upload')}
        </label>
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={upload.isPending}
          className="block max-w-full text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file !== undefined) upload.mutate(file);
          }}
        />
        <FormError message={upload.error === null ? null : errorMessage(upload.error)} />
        {upload.data?.status === 'rejected' && upload.data.rejectReason !== null ? (
          <FormError message={t(`media.reasons.${upload.data.rejectReason}`)} />
        ) : null}
      </Can>
    </fieldset>
  );
}
