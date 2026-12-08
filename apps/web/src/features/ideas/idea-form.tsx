import { useMutation } from '@tanstack/react-query';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
  COVER_PALETTES,
  type CreateIdeaInput,
  createIdeaSchema,
  RESOURCE_LABELS,
  RESOURCES,
  type Resource,
} from '@yet-to-be/shared';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { readPreview, resizeImage } from '@yet-to-be/ui';
import { cn } from '../../shared/lib/cn';
import { Icon } from '../../shared/ui/icons';
import { useToast } from '../../shared/ui/toast';
import { btnLime, chip } from '../../shared/ui/zine';
import { communityApi } from '../community/api';
import { DOTS } from '../community/category-dot';
import { Cover } from './cover';

const input = 'mt-1.5 block';
const label = 'block';
const legend = 'text-paper/70 font-mono text-[10.5px] font-bold tracking-wider uppercase';

export interface Draft {
  coverPalette: number;
  coverAssetId: string | null;
  title: string;
  category: Category | '';
  description: string;
  resources: Resource[];
  needs: string;
  goal: string;
  fundUrl: string;
  fundGot: string;
  fundNeed: string;
}

export const EMPTY_DRAFT: Draft = {
  coverPalette: 0,
  coverAssetId: null,
  title: '',
  category: '',
  description: '',
  resources: [],
  needs: '',
  goal: '',
  fundUrl: '',
  fundGot: '',
  fundNeed: '',
};

const amount = (value: string): number | null => (value === '' ? null : Number(value));
const digits = (value: string) => value.replace(/\D/g, '').slice(0, 9);

/** Чернетка → тіло запиту; null — щось заповнено неправильно. */
function toInput(draft: Draft, cityId: string): CreateIdeaInput | null {
  const parsed = createIdeaSchema.safeParse({
    ...draft,
    cityId,
    needs: draft.needs.trim() === '' ? null : draft.needs,
    goal: draft.goal.trim() === '' ? null : Number(draft.goal),
    fundUrl: draft.fundUrl.trim() === '' ? null : draft.fundUrl.trim(),
    fundGot: amount(draft.fundGot),
    fundNeed: amount(draft.fundNeed) === 0 ? null : amount(draft.fundNeed),
  });
  return parsed.success ? parsed.data : null;
}

/** Поля екрана 10 «Створити ідею»; той самий набір — для редагування. */
export function IdeaForm({
  draft,
  cityId,
  photo,
  onPhoto,
  submitLabel,
  pending = false,
  onChange,
  onSubmit,
}: {
  draft: Draft;
  /** Місто не обирають — його дає сторінка. */
  cityId: string;
  /** Прев'ю фото; живе на сторінці, щоб пережити перехід у «Перегляд». */
  photo: string | null;
  onPhoto: (url: string | null) => void;
  submitLabel: string;
  pending?: boolean;
  onChange: (draft: Draft) => void;
  onSubmit: (input: CreateIdeaInput) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [checked, setChecked] = useState(false);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    onChange({ ...draft, [key]: value });
  };
  // Якщо нове фото не завантажиться, повертаємо те, що було.
  const previous = useRef<string | null>(null);
  const upload = useMutation({
    mutationFn: async (file: File) => {
      previous.current = photo;
      // Спершу показуємо фото, а вже потім відправляємо: перевірка на сервері триває довше.
      onPhoto(await readPreview(file));
      return communityApi.uploadCover(await resizeImage(file));
    },
    onSuccess: (asset) => {
      set('coverAssetId', asset.id);
    },
    onError: (error) => {
      onPhoto(previous.current);
      toast.error(errorMessage(error));
    },
  });
  const error = (show: boolean, text: string) =>
    checked && show ? (
      <span role="alert" className="text-pink mt-1 block text-[11px]">
        {text}
      </span>
    ) : null;
  const titleBad = draft.title.trim().length < 3;
  const descriptionBad = draft.description.trim().length < 10;

  return (
    <form
      noValidate
      className="zine-form space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setChecked(true);
        if (titleBad || draft.category === '' || descriptionBad) {
          toast.error(t('create.fill'));
          return;
        }
        const fundUrl = draft.fundUrl.trim();
        if (fundUrl !== '' && !fundUrl.startsWith('https://')) {
          toast.error(t('create.badUrl'));
          return;
        }
        const parsed = toInput(draft, cityId);
        if (parsed === null) toast.error(t('create.invalid'));
        else onSubmit(parsed);
      }}
    >
      <fieldset>
        <legend className={legend}>{t('create.cover')}</legend>
        <label className="border-paper/50 focus-within:border-lime mt-1.5 relative flex h-[150px] cursor-pointer overflow-hidden flex-col items-center justify-center gap-1.5 rounded-[14px] border-2 border-dashed">
          {photo === null && draft.coverAssetId === null ? (
            // Без фото показуємо вибраний фон так, як його побачать у стрічці.
            <span data-testid="cover-preview" className="absolute inset-0">
              <Cover
                palette={draft.coverPalette}
                word={draft.category === '' ? 'АБВ' : CATEGORY_LABELS[draft.category]}
                height={150}
                className="block h-full w-full"
              />
            </span>
          ) : photo === null ? (
            <Icon name="image" size={22} />
          ) : (
            <img
              src={photo}
              alt={t('create.photoPreview')}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <span
            className={cn(
              'bg-ink/80 absolute top-2 rounded-full px-3 py-1 text-xs',
              draft.coverAssetId === null && !upload.isPending && "before:content-['+_']",
            )}
          >
            {upload.isPending
              ? t('create.uploading')
              : draft.coverAssetId === null
                ? t('create.photo')
                : t('create.photoReady')}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label={t('create.photo')}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload.mutate(file);
              event.target.value = '';
            }}
          />
        </label>
        {photo === null && draft.coverAssetId === null ? null : (
          <button
            type="button"
            className="mt-1 text-xs underline"
            onClick={() => {
              set('coverAssetId', null);
              onPhoto(null);
            }}
          >
            {t('create.removePhoto')}
          </button>
        )}
        <div className="mt-2 grid grid-cols-6 gap-1.5">
          {Array.from({ length: COVER_PALETTES }, (_, palette) => (
            <button
              key={palette}
              type="button"
              aria-label={t('create.coverOption', { number: palette + 1 })}
              aria-pressed={draft.coverPalette === palette}
              className={cn(
                'h-[46px] overflow-hidden rounded-lg border-2',
                draft.coverPalette === palette ? 'border-lime -rotate-3' : 'border-transparent',
              )}
              onClick={() => {
                // Вибір фону прибирає фото: інакше фон не було б видно.
                onChange({ ...draft, coverPalette: palette, coverAssetId: null });
                onPhoto(null);
              }}
            >
              <Cover
                palette={palette}
                word="АБВ"
                width={120}
                height={96}
                wordSize={46}
                className="block h-full w-full"
              />
            </button>
          ))}
        </div>
      </fieldset>

      <label className={label}>
        {t('create.name')}
        <input
          className={input}
          maxLength={80}
          placeholder={t('create.namePlaceholder')}
          value={draft.title}
          onChange={(event) => {
            set('title', event.target.value);
          }}
        />
        {error(titleBad, t('create.needName'))}
      </label>

      <fieldset>
        <legend className={legend}>{t('create.category')}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {CATEGORIES.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={draft.category === key}
              className={cn(chip(draft.category === key), 'flex items-center gap-1.5')}
              onClick={() => {
                set('category', key);
              }}
            >
              <i aria-hidden="true" className={cn('h-[7px] w-[7px] rounded-full', DOTS[key])} />
              {CATEGORY_LABELS[key]}
            </button>
          ))}
        </div>
        {error(draft.category === '', t('create.needCategory'))}
      </fieldset>

      <label className={label}>
        {t('create.description')}
        <textarea
          rows={5}
          maxLength={5000}
          className={input}
          placeholder={t('create.descriptionPlaceholder')}
          value={draft.description}
          onChange={(event) => {
            set('description', event.target.value);
          }}
        />
        {error(descriptionBad, t('create.needDescription'))}
      </label>

      <fieldset>
        <legend className={legend}>{t('create.resources')}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {RESOURCES.map((resource) => {
            const on = draft.resources.includes(resource);
            return (
              <button
                key={resource}
                type="button"
                aria-pressed={on}
                className={chip(on)}
                onClick={() => {
                  set(
                    'resources',
                    on
                      ? draft.resources.filter((item) => item !== resource)
                      : [...draft.resources, resource],
                  );
                }}
              >
                <span aria-hidden="true">{on ? '✓ ' : '+ '}</span>
                {RESOURCE_LABELS[resource]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className={label}>
        {t('create.needs')}
        <textarea
          rows={3}
          maxLength={1000}
          className={input}
          placeholder={t('create.needsPlaceholder')}
          value={draft.needs}
          onChange={(event) => {
            set('needs', event.target.value);
          }}
        />
      </label>
      <label className={label}>
        {t('create.goal')}
        <input
          className={input}
          inputMode="numeric"
          placeholder="50"
          value={draft.goal}
          onChange={(event) => {
            set('goal', event.target.value.replace(/\D/g, '').slice(0, 6));
          }}
        />
      </label>
      <label className={label}>
        {t('create.fundUrl')}
        <input
          type="url"
          className={input}
          placeholder="https://send.monobank.ua/jar/..."
          value={draft.fundUrl}
          onChange={(event) => {
            set('fundUrl', event.target.value);
          }}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        {(['fundNeed', 'fundGot'] as const).map((key) => (
          <label key={key} className={label}>
            {t(`create.${key}`)}
            <input
              className={input}
              inputMode="numeric"
              value={draft[key]}
              onChange={(event) => {
                set(key, digits(event.target.value));
              }}
            />
          </label>
        ))}
      </div>

      <button
        type="submit"
        disabled={pending || upload.isPending || cityId === ''}
        className={`${btnLime} w-full gap-2`}
      >
        <Icon name="eye" size={16} />
        {submitLabel}
      </button>
    </form>
  );
}
