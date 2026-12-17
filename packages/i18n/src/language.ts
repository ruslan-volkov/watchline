export const LANGUAGES = ['fr', 'en'] as const;

export type Language = (typeof LANGUAGES)[number];

const isLanguage = (code: string): code is Language =>
  (LANGUAGES as readonly string[]).includes(code);

export function defaultLanguage(tag: string | null | undefined): Language {
  const code = (tag ?? '').split(/[-_]/)[0].toLowerCase();
  return isLanguage(code) ? code : 'en';
}

export function appLanguage(
  profile: { language: Language } | null,
  deviceLanguage: string | null | undefined,
): Language {
  return profile?.language ?? defaultLanguage(deviceLanguage);
}
