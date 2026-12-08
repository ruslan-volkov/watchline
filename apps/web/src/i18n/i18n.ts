import i18next from 'i18next';

import {
  addSharedFormatters,
  defaultLanguage,
  type Language,
  SHARED_NAMESPACE,
  type SharedMessages,
  sharedResources,
} from '@watchline/i18n';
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

/** The web's i18next instance: the messages it shares with the phone and its own screen
 *  copy, in French and English. It starts in the browser's Language. */
export const i18n = i18next.createInstance();
void i18n.init({
  lng: defaultLanguage(navigator.language),
  resources: { fr: resourcesIn('fr'), en: resourcesIn('en') },
  ns: [WEB_NAMESPACE, SHARED_NAMESPACE],
  defaultNS: WEB_NAMESPACE,
  // Synchronous: the resources are bundled, and the first render needs them.
  initAsync: false,
  // React escapes what it renders.
  interpolation: { escapeValue: false },
});
addSharedFormatters(i18n);

/** Keeps the page's `lang` on the active Language, for screen readers, hyphenation and
 *  the browser's translation offer. */
export function keepDocumentLanguage(page: Document) {
  page.documentElement.lang = i18n.language;
  i18n.on('languageChanged', (language) => {
    page.documentElement.lang = language;
  });
}
