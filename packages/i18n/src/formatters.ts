import { SHARED_NAMESPACE } from './messages';

// The formatters the shared messages use, through Intl: `{{date, longDate}}`, `{{date, dayMonth}}`,
// `{{date, monthYear}}` and `{{episodes, episodeList}}`. Each app registers them on its i18next
// instance with addSharedFormatters, which is typed by shape so this package imports nothing.

interface EpisodeRef {
  seasonNumber: number;
  episodeNumber: number;
}

export interface FormattingInstance {
  t(
    key: 'entryError.andMore',
    options: { lng?: string; ns: typeof SHARED_NAMESPACE; count: number; episodes: string },
  ): string;
  services: {
    formatter?: {
      add(
        name: string,
        format: (
          value: unknown,
          lng: string | undefined,
          options: Record<string, unknown>,
        ) => string,
      ): void;
    };
  };
}

/**
 * A day as a reader says it: « 1er mars 2026 », "March 1, 2026". `isoDate` is a calendar
 * day (YYYY-MM-DD), read in local time so no time zone moves it to the day before.
 */
export function longDate(isoDate: string, lng: string): string {
  const text = new Intl.DateTimeFormat(lng, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${isoDate}T00:00:00`));
  return lng === 'fr' ? text.replace(/^1 /, '1er ') : text;
}

export function dayMonth(isoDate: string, lng: string): string {
  return new Intl.DateTimeFormat(lng, { day: 'numeric', month: 'short' }).format(
    new Date(`${isoDate}T00:00:00`),
  );
}

export function monthYear(isoDate: string, lng: string): string {
  const text = new Intl.DateTimeFormat(lng, { month: 'long', year: 'numeric' }).format(
    new Date(`${isoDate}T00:00:00`),
  );
  return text.charAt(0).toLocaleUpperCase(lng) + text.slice(1);
}

const episodeLabel = (e: EpisodeRef) => `S${e.seasonNumber}E${e.episodeNumber}`;

const isEpisodeList = (value: unknown): value is EpisodeRef[] => Array.isArray(value);

export function addSharedFormatters(instance: FormattingInstance): void {
  const formatter = instance.services.formatter;
  if (!formatter) throw new Error('i18next has no formatter: call init() first.');
  formatter.add('longDate', (value, lng) => longDate(String(value), lng ?? 'fr'));
  formatter.add('dayMonth', (value, lng) => dayMonth(String(value), lng ?? 'fr'));
  formatter.add('monthYear', (value, lng) => monthYear(String(value), lng ?? 'fr'));
  formatter.add('episodeList', (value, lng, options) => {
    if (!isEpisodeList(value)) return '';
    const max = Number(options.max ?? value.length);
    const episodes = value.slice(0, max).map(episodeLabel).join(', ');
    const more = value.length - max;
    if (more <= 0) return episodes;
    return instance.t('entryError.andMore', { lng, ns: SHARED_NAMESPACE, count: more, episodes });
  });
}
