import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { uk } from './uk';

void i18n.use(initReactI18next).init({
  resources: { uk: { translation: uk } },
  lng: 'uk',
  fallbackLng: 'uk',
  interpolation: { escapeValue: false },
  nsSeparator: false,
});

export { i18n };
