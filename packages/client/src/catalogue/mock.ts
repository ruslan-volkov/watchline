import {
  type EpisodeInfo,
  type MediaDetails,
  type MediaSummary,
  type MediaType,
  type SeasonInfo,
  type ShowStatus,
  todayIn,
} from '@watchline/domain';
import type { MediaProvider } from './mediaProvider';

import { FIXTURES } from '../../../../supabase/functions/sync-media/fixtures';

function offsetDate(today: string, days: number): string {
  const [year, month, day] = today.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function makeSeason(
  seasonNumber: number,
  count: number,
  titles: string[],
  firstAirOffset: number | null,
  today: string,
): SeasonInfo {
  const episodes: EpisodeInfo[] = [];
  for (let i = 0; i < count; i += 1) {
    episodes.push({
      seasonNumber,
      episodeNumber: i + 1,
      title: titles[i] ?? `Épisode ${i + 1}`,
      airDate: firstAirOffset === null ? null : offsetDate(today, firstAirOffset + i * 7),
    });
  }
  return { seasonNumber, name: `Saison ${seasonNumber}`, episodes };
}

export type MockEntry = MediaDetails & { seasons?: SeasonInfo[] };

const mockEntries = (today: string): MockEntry[] =>
  FIXTURES.map((f) => ({
    tmdbId: f.tmdbId,
    mediaType: f.mediaType,
    title: f.title,
    posterPath: null,
    releaseDate: f.releaseOffset === null ? null : offsetDate(today, f.releaseOffset),
    overview: f.overview,
    ...(f.seasons
      ? {
          seasons: f.seasons
            .filter((season) => season.seasonNumber > 0)
            .map((season) =>
              makeSeason(
                season.seasonNumber,
                season.episodeCount,
                season.episodeTitles,
                season.firstAirOffset,
                today,
              ),
            ),
        }
      : {}),
  }));

function toDetails(e: MockEntry): MediaDetails {
  const { seasons, ...details } = e;
  return details;
}

function toSummary(e: MockEntry): MediaSummary {
  return toDetails(e);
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
  today = todayIn(undefined, new Date()),
}: {
  today?: string;
} = {}): MediaProvider {
  const all = mockEntries(today);
  const findDetails = (tmdbId: number, mediaType: MediaType) =>
    all.find((e) => e.tmdbId === tmdbId && e.mediaType === mediaType) ?? null;

  return {
    async search(query: string): Promise<MediaSummary[]> {
      const q = query.trim().toLowerCase();
      if (!q) return delay(all.map(toSummary));
      const matches = all.filter((e) => e.title.toLowerCase().includes(q));
      return delay(matches.map(toSummary));
    },

    async getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null> {
      const entry = findDetails(tmdbId, mediaType);
      return delay(entry && toDetails(entry));
    },

    async getShowStatus(tmdbId: number) {
      return delay(showStatusOn(findDetails(tmdbId, 'tv'), today));
    },

    async trending(): Promise<MediaSummary[]> {
      return delay(all.map(toSummary));
    },

    // The mock has no TVDB ids; the TMDB id stands in so a fake Sonarr can be tried.
    async getTvdbId(tmdbId: number): Promise<number | null> {
      return delay(tmdbId);
    },
  };
}
