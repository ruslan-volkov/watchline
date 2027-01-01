export type MediaType = 'movie' | 'tv';

export type IsoDate = string;

export type Run = 'unreleased' | 'running' | 'ended' | 'canceled';

export type Language = 'fr' | 'en';

export type InEachLanguage = Record<Language, string | null>;

const present = (text: string | null): text is string => text !== null && text.trim() !== '';

export const otherLanguage = (language: Language): Language => (language === 'fr' ? 'en' : 'fr');

export function inLanguage<T extends string | null>(
  language: Language,
  text: InEachLanguage,
  lastResort: T,
): string | T {
  const other = otherLanguage(language);
  if (present(text[language])) return text[language];
  if (present(text[other])) return text[other];
  return lastResort;
}

export interface CatalogueRef {
  mediaType: MediaType;
  tmdbId: number;
}

export interface EpisodeSnapshot {
  episodeNumber: number;
  title: InEachLanguage;
  airDate: IsoDate | null;
}

export interface SeasonSnapshot {
  seasonNumber: number;
  name: InEachLanguage;
  isSpecial: boolean;
  episodes: EpisodeSnapshot[];
}

export interface MediaSnapshot {
  ref: CatalogueRef;
  title: InEachLanguage;
  originalTitle: string;
  overview: InEachLanguage;
  /** Full image URL, as the app has always stored it. */
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: IsoDate | null;
  run: Run | null;
  seasons: SeasonSnapshot[];
}

export type CatalogueErrorKind = 'not_found' | 'unavailable';

export class CatalogueError extends Error {
  constructor(
    readonly kind: CatalogueErrorKind,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'CatalogueError';
  }
}

export interface Catalogue {
  fetch(ref: CatalogueRef): Promise<MediaSnapshot>;
}

export type MediaSummarySnapshot = Omit<MediaSnapshot, 'run' | 'seasons'>;

export interface CatalogueSearch {
  search(query: string): Promise<MediaSummarySnapshot[]>;
  trending(): Promise<MediaSummarySnapshot[]>;
}

export interface EpisodeRefSnapshot extends EpisodeSnapshot {
  seasonNumber: number;
}

export interface SeasonSummarySnapshot extends Omit<SeasonSnapshot, 'episodes'> {
  episodeCount: number;
}

/**
 * What a Media's details page shows, read in one Language. Its texts keep the shape of
 * every Language, so `inLanguage` still falls back; the Catalogue leaves null what that one
 * read can't tell, such as a Season's name in the other Language.
 */
export interface MediaDetailsSnapshot extends MediaSummarySnapshot {
  run: Run | null;
  seasons: SeasonSummarySnapshot[];
  lastEpisode: EpisodeRefSnapshot | null;
  nextEpisode: EpisodeRefSnapshot | null;
}

export interface CatalogueDetails {
  details(ref: CatalogueRef, language: Language): Promise<MediaDetailsSnapshot>;
}

export interface CatalogueSimilar {
  similar(ref: CatalogueRef, language: Language): Promise<MediaSummarySnapshot[]>;
}
