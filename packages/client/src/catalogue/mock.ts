import {
  type EpisodeInfo,
  type MediaDetails,
  type MediaSummary,
  type MediaType,
  type SeasonInfo,
  type ShowStatus,
  todayIn,
} from '@watchline/domain';
import type { Language } from '../language/inLanguage';
import type { MediaProvider } from './mediaProvider';

import {
  FIXTURES,
  type FixtureMedia,
  type FixtureSeason,
  similarFixtures,
} from '@watchline/functions/sync-media/fixtures';

const GENERIC_NAME = {
  season: { fr: (n: number) => `Saison ${n}`, en: (n: number) => `Season ${n}` },
  episode: { fr: (n: number) => `Épisode ${n}`, en: (n: number) => `Episode ${n}` },
} satisfies Record<string, Record<Language, unknown>>;

const textsIn = (f: FixtureMedia, language: Language) =>
  language === 'en'
    ? { title: f.titleEn, overview: f.overviewEn ?? f.overview }
    : { title: f.title, overview: f.overview };

const episodeTitlesIn = (season: FixtureSeason, language: Language) =>
  language === 'en' ? season.episodeTitlesEn : season.episodeTitles;

function offsetDate(today: string, days: number): string {
  const [year, month, day] = today.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function makeSeason(season: FixtureSeason, language: Language, today: string): SeasonInfo {
  const { seasonNumber, episodeCount, firstAirOffset } = season;
  const titles = episodeTitlesIn(season, language);
  const episodes: EpisodeInfo[] = [];
  for (let i = 0; i < episodeCount; i += 1) {
    episodes.push({
      seasonNumber,
      episodeNumber: i + 1,
      title: titles[i] ?? GENERIC_NAME.episode[language](i + 1),
      airDate: firstAirOffset === null ? null : offsetDate(today, firstAirOffset + i * 7),
    });
  }
  return { seasonNumber, name: GENERIC_NAME.season[language](seasonNumber), episodes };
}

export type MockEntry = MediaDetails & { seasons?: SeasonInfo[] };

const mockEntries = (language: Language, today: string): MockEntry[] =>
  FIXTURES.map((f) => ({
    tmdbId: f.tmdbId,
    mediaType: f.mediaType,
    ...textsIn(f, language),
    posterPath: null,
    releaseDate: f.releaseOffset === null ? null : offsetDate(today, f.releaseOffset),
    ...(f.seasons
      ? {
          seasons: f.seasons
            .filter((season) => season.seasonNumber > 0)
            .map((season) => makeSeason(season, language, today)),
        }
      : {}),
  }));

function toDetails(e: MockEntry): MediaDetails {
  const { seasons, ...details } = e;
  return details;
}

async function delay<T>(value: T, ms = 250): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export function showStatusOn(details: MockEntry | null, today: string): ShowStatus {
  const dated = (details?.seasons ?? [])
    .flatMap((s) => s.episodes)
    .filter((e): e is EpisodeInfo & { airDate: string } => !!e.airDate);
  const aired = dated.filter((e) => e.airDate <= today);
  return {
    status: details?.status ?? null,
    lastAirDate: aired[aired.length - 1]?.airDate ?? null,
    lastEpisodeToAir: aired[aired.length - 1] ?? null,
    nextEpisodeToAir: dated.find((e) => e.airDate > today) ?? null,
  };
}

export function createMockMediaProvider({
  language,
  today = todayIn(undefined, new Date()),
}: {
  language: Language;
  today?: string;
}): MediaProvider {
  const all = mockEntries(language, today);
  const findDetails = (tmdbId: number, mediaType: MediaType) =>
    all.find((e) => e.tmdbId === tmdbId && e.mediaType === mediaType) ?? null;

  return {
    async search(query: string): Promise<MediaSummary[]> {
      const q = query.trim().toLowerCase();
      if (!q) return delay(all.map(toDetails));
      const matches = all.filter((e) => e.title.toLowerCase().includes(q));
      return delay(matches.map(toDetails));
    },

    async getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null> {
      const entry = findDetails(tmdbId, mediaType);
      return delay(entry && toDetails(entry));
    },

    async getShowStatus(tmdbId: number) {
      return delay(showStatusOn(findDetails(tmdbId, 'tv'), today));
    },

    async trending(): Promise<MediaSummary[]> {
      return delay(all.map(toDetails));
    },

    async similar(tmdbId: number, mediaType: MediaType): Promise<MediaSummary[]> {
      if (!findDetails(tmdbId, mediaType)) return delay([]);
      const similar = similarFixtures({ mediaType, tmdbId });
      return delay(
        similar.flatMap((f) => {
          const entry = findDetails(f.tmdbId, f.mediaType);
          return entry ? [toDetails(entry)] : [];
        }),
      );
    },

    // The mock has no TVDB ids; the TMDB id stands in so a fake Sonarr can be tried.
    async getTvdbId(tmdbId: number): Promise<number | null> {
      return delay(tmdbId);
    },
  };
}
