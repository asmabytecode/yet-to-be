import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormError, resizeImage, SelectField } from '@yet-to-be/ui';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { adminApi, keys } from '../../api/admin-api';
import { Can } from '../../app/access';
import { errorMessage } from '../../shared-errors';

/** Вибір готового зображення з медіатеки (посилатися можна лише на ready-файли). */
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
  const upload = useMutation({
    mutationFn: async (file: File) => {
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
  });
  const selected = items.find((item) => item.id === value);
  return (
    <div className="space-y-2">
      <SelectField
        label={label}
        value={value ?? ''}
        onChange={(event) => {
          onChange(event.target.value === '' ? null : event.target.value);
        }}
      >
        <option value="">{t('events.noCover')}</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {`${item.id.slice(0, 8)} · ${String(item.width ?? 0)}×${String(item.height ?? 0)}`}
          </option>
        ))}
      </SelectField>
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
      {selected?.variants?.thumb === undefined ? null : (
        <img src={selected.variants.thumb} alt="" className="h-20 rounded object-cover" />
      )}
    </div>
  );
}
