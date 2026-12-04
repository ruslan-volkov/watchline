import type {
  EpisodeInfo,
  MediaDetails,
  MediaSummary,
  MediaType,
  SeasonInfo,
} from '@watchline/domain';
import type { MediaProvider } from './mediaProvider';

import { FIXTURES } from '../../../../supabase/functions/sync-media/fixtures';

/** Days offset from today -> ISO date (YYYY-MM-DD). Keeps the demo timeline alive. */
function offsetDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function makeSeason(
  seasonNumber: number,
  count: number,
  titles: string[],
  firstAirOffset: number | null,
): SeasonInfo {
  const episodes: EpisodeInfo[] = [];
  for (let i = 0; i < count; i += 1) {
    // One episode a week; some land in the future to populate the timeline.
    episodes.push({
      seasonNumber,
      episodeNumber: i + 1,
      title: titles[i] ?? `Épisode ${i + 1}`,
      airDate: firstAirOffset === null ? null : offsetDate(firstAirOffset + i * 7),
    });
  }
  return { seasonNumber, name: `Saison ${seasonNumber}`, episodes };
}

type MockEntry = MediaDetails;

/** The same Media sync-media copies when it has no TMDB token, so a title found here can be tracked. */
const ALL: MockEntry[] = FIXTURES.map((f) => ({
  tmdbId: f.tmdbId,
  mediaType: f.mediaType,
  title: f.title,
  posterPath: null,
  releaseDate: f.releaseOffset === null ? null : offsetDate(f.releaseOffset),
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

export const mockMediaProvider: MediaProvider = {
  async search(query: string): Promise<MediaSummary[]> {
    const q = query.trim().toLowerCase();
    if (!q) return delay(ALL.map(toSummary));
    const matches = ALL.filter((e) => e.title.toLowerCase().includes(q));
    return delay(matches.map(toSummary));
  },

  async getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null> {
    const found = ALL.find((e) => e.tmdbId === tmdbId && e.mediaType === mediaType);
    return delay(found ?? null);
  },

  async getShowStatus(tmdbId: number) {
    // Derived from the mock's own episode lists, so the shape matches TMDB's.
    const details = await mockMediaProvider.getDetails(tmdbId, 'tv');
    const today = new Date().toISOString().slice(0, 10);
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
  },

  async trending(): Promise<MediaSummary[]> {
    return delay(ALL.map(toSummary));
  },

  // The mock has no TVDB ids; the TMDB id stands in so a fake Sonarr can be tried.
  async getTvdbId(tmdbId: number): Promise<number | null> {
    return delay(tmdbId);
  },
};
