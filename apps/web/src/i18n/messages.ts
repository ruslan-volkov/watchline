import type { Language } from '@watchline/i18n';

/** The namespace of the web's screen copy, beside the `shared` one of @watchline/i18n. */
export const WEB_NAMESPACE = 'web' as const;

/** The web's screen copy. A key missing from one Language is a type error. */
export type WebMessages = {
  placeholder: {
    line: string;
  };
};

const fr: WebMessages = {
  placeholder: {
    line: 'Watchline arrive bientôt sur le web.',
  },
};

const en: WebMessages = {
  placeholder: {
    line: 'Watchline is coming to the web soon.',
  },
};

export const webResources = {
  fr: { [WEB_NAMESPACE]: fr },
  en: { [WEB_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof WEB_NAMESPACE, WebMessages>>;
