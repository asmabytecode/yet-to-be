import { useMutation } from '@tanstack/react-query';
import {
  CONTACT_TYPES,
  type ContactType,
  createOfferSchema,
  type IdeaDto,
  type Resource,
  RESOURCE_LABELS,
  RESOURCES,
} from '@yet-to-be/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../shared/api/errors';
import { cn } from '../../shared/lib/cn';
import { Icon } from '../../shared/ui/icons';
import { Option } from '../../shared/ui/option';
import { Sheet } from '../../shared/ui/sheet';
import { useToast } from '../../shared/ui/toast';
import { communityApi } from '../community/api';
import { useRefreshCommunity } from '../community/hooks';

const CONTACT_NAMES: Record<ContactType, string> = {
  telegram: 'Telegram',
  instagram: 'Instagram',
  email: 'Email',
};
/** Екран 09 «Шторка — Хочу допомогти». */
export function HelpSheet({ idea, onClose }: { idea: IdeaDto; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const refresh = useRefreshCommunity();
  const [types, setTypes] = useState<Resource[]>([]);
  const [message, setMessage] = useState('');
  const [contactType, setContactType] = useState<ContactType>('telegram');
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: () => communityApi.offer(idea.id, { types, message, contactType, contact }),
    onSuccess: async () => {
      toast.success(t('help.sent'));
      onClose();
      await refresh();
    },
    onError: (failure) => {
      setError(errorMessage(failure));
    },
  });

  return (
    <Sheet
      title={t('help.title')}
      subtitle={t('help.hint')}
      titleClass="text-[34px]"
      onClose={onClose}
    >
      <form
        noValidate
        className="zine-form zine-paper space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (types.length === 0) setError(t('help.needType'));
          else if (contact.trim().length < 3) setError(t('help.needContact'));
          else if (!createOfferSchema.safeParse({ types, message, contactType, contact }).success) {
            setError(t('help.badContact'));
          } else {
            setError(null);
            send.mutate();
          }
        }}
      >
        <p className="font-mono text-[11px] uppercase">
          «{idea.title}» · {idea.authorName}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {RESOURCES.map((resource) => {
            const on = types.includes(resource);
            return (
              <Option
                key={resource}
                on={on}
                onClick={() => {
                  setTypes(on ? types.filter((item) => item !== resource) : [...types, resource]);
                }}
              >
                {RESOURCE_LABELS[resource]}
              </Option>
            );
          })}
        </div>
        <label className="block text-[11px] font-bold">
          {t('help.describe')}
          <textarea
            rows={3}
            maxLength={1000}
            className="mt-1.5 block"
            placeholder="Напр., маю проєктор і можу привезти його в суботу"
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
            }}
          />
        </label>
        <p className="-mb-2 font-mono text-[10.5px] font-bold uppercase">{t('help.how')}</p>
        <div className="grid grid-cols-3 gap-2 pt-2">
          {CONTACT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={contactType === type}
              className={cn(
                'font-display border-ink h-10 rounded-xl border-2 text-xs font-black uppercase',
                contactType === type && 'bg-ink text-lime',
              )}
              onClick={() => {
                setContactType(type);
              }}
            >
              {CONTACT_NAMES[type]}
            </button>
          ))}
        </div>
        <label className="block text-[11px] font-bold">
          {t('help.contact')}
          <input
            maxLength={120}
            className="mt-1.5 block"
            placeholder={contactType === 'email' ? 'you@mail.com' : '@username'}
            value={contact}
            onChange={(event) => {
              setContact(event.target.value);
            }}
          />
        </label>
        {error === null ? null : (
          <p role="alert" className="text-flame font-mono text-xs font-bold uppercase">
            {error}
          </p>
        )}
        <p className="flex gap-2 rounded-[10px] border-[1.5px] border-dashed p-3 font-mono text-[10px] uppercase">
          <Icon name="lock" size={14} className="shrink-0" />
          {t('help.privacy')}
        </p>
        <button
          type="submit"
          disabled={send.isPending}
          className="font-display bg-ink text-paper h-12 w-full rounded-full font-black uppercase"
        >
          {t('help.send')} →
        </button>
      </form>
    </Sheet>
  );
}
