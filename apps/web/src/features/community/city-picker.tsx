import type { CityDto } from '@yet-to-be/shared';
import { useTranslation } from 'react-i18next';
import { Option } from '../../shared/ui/option';
import { Sheet } from '../../shared/ui/sheet';

/** Шторка «Твоє місто»; `all` — без фільтра за містом. */
export function CityPicker({
  cities,
  selected,
  onPick,
  onClose,
}: {
  cities: CityDto[];
  selected: string;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet title={t('ideas.yourCity')} onClose={onClose}>
      <ul className="space-y-2">
        {[{ id: 'all', name: t('ideas.allCities') }, ...cities].map((city) => (
          <li key={city.id}>
            <Option
              on={city.id === selected}
              onClick={() => {
                onPick(city.id);
              }}
            >
              {city.name}
            </Option>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
