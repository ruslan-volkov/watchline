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

/** `days` after `today`, both YYYY-MM-DD. Offsets from today keep the demo Timeline alive. */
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
    // One episode a week; some land in the future to populate the timeline.
    episodes.push({
      seasonNumber,
      episodeNumber: i + 1,
      title: titles[i] ?? `Épisode ${i + 1}`,
      airDate: firstAirOffset === null ? null : offsetDate(today, firstAirOffset + i * 7),
    });
  }
  return { seasonNumber, name: `Saison ${seasonNumber}`, episodes };
}

type MockEntry = MediaDetails;

/** The same Media sync-media copies when it has no TMDB token, so a title found here can be tracked. */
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
          // Like the TMDB provider, the app's own Season lists leave the Specials out.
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

function toSummary(e: MockEntry): MediaSummary {
  const { seasons, ...summary } = e;
  return summary;
}

async function delay<T>(value: T, ms = 250): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

/**
 * A Series' show status on `today` (YYYY-MM-DD), from its own Episode lists, in the shape
 * TMDB answers with. An Episode airing today has Aired.
 */
export function showStatusOn(details: MediaDetails | null, today: string): ShowStatus {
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

/**
 * The offline Catalogue, dated from `today` (YYYY-MM-DD): its Episodes and releases sit at
 * fixed offsets from it, and it decides what has Aired on it. Without one, it reads the
 * device's clock once, here.
 */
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
      return delay(findDetails(tmdbId, mediaType));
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
