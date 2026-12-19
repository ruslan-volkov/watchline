import i18next from 'i18next';

import {
  addSharedFormatters,
  type Language,
  SHARED_NAMESPACE,
  type SharedMessages,
  sharedResources,
} from '@watchline/i18n';
import { initialLanguage } from '../account/browserPreferences';
import { WEB_NAMESPACE, type WebMessages, webResources } from './messages';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof WEB_NAMESPACE;
    resources: { [SHARED_NAMESPACE]: SharedMessages; [WEB_NAMESPACE]: WebMessages };
  }
}

const resourcesIn = (language: Language) => ({
  ...sharedResources[language],
  ...webResources[language],
});

export const i18n = i18next.createInstance();
void i18n.init({
  lng: initialLanguage(),
  resources: { fr: resourcesIn('fr'), en: resourcesIn('en') },
  ns: [WEB_NAMESPACE, SHARED_NAMESPACE],
  defaultNS: WEB_NAMESPACE,
  // Synchronous: the resources are bundled, and the first render needs them.
  initAsync: false,
  interpolation: { escapeValue: false },
});
addSharedFormatters(i18n);

export function keepDocumentLanguage(page: Document) {
  page.documentElement.lang = i18n.language;
  i18n.on('languageChanged', (language) => {
    page.documentElement.lang = language;
  });
}
