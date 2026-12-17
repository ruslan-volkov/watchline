import type { Enums } from '@watchline/domain';

export type Language = Enums<'app_language'>;

export function inLanguage(language: Language, french: string, english: string | null): string {
  return language === 'en' ? (english ?? french) : french;
}

export function mediaInLanguage<M extends { title: string; title_en?: string | null }>(
  media: M,
  language: Language,
): M {
  return { ...media, title: inLanguage(language, media.title, media.title_en ?? null) };
}
