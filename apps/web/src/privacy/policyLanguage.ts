import { LANGUAGES, type Language } from '@watchline/i18n';

export function policyLanguage(raw: Record<string, unknown>): { lang?: Language } {
  const lang = LANGUAGES.find((language) => language === raw.lang);
  return lang ? { lang } : {};
}
