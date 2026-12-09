/** The Languages Watchline speaks. */
export const LANGUAGES = ['fr', 'en'] as const;

/** French or English: what a User reads Watchline in. */
export type Language = (typeof LANGUAGES)[number];

const isLanguage = (code: string): code is Language =>
  (LANGUAGES as readonly string[]).includes(code);

/**
 * A new User's Language: the device's or browser's language (a BCP 47 tag such as
 * `fr-CA`) when it is French or English, otherwise English.
 */
export function defaultLanguage(tag: string | null | undefined): Language {
  const code = (tag ?? '').split(/[-_]/)[0].toLowerCase();
  return isLanguage(code) ? code : 'en';
}
