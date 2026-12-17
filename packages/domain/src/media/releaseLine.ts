import { daysUntil } from '../time/timeGrouping';
import type { MediaDetails } from './types';

export type ReleaseCode =
  | {
      kind:
        | 'unannounced'
        | 'releasesToday'
        | 'premiereUnannounced'
        | 'ended'
        | 'canceled'
        | 'undatedReturn';
    }
  | {
      kind:
        | 'releasesOn'
        | 'releasedOn'
        | 'premiere'
        | 'endedLastEpisodeOn'
        | 'canceledLastEpisodeOn'
        | 'undatedReturnLastEpisodeOn'
        | 'lastEpisodeOn';
      date: string;
    }
  | { kind: 'returns'; date: string; season: number }
  | { kind: 'nextEpisode'; date: string; season: number; episode: number };

export type ReleaseLine = ReleaseCode & {
  upcoming: boolean;
};

const ENDED = new Set(['Ended', 'Canceled']);
// biome-ignore lint/plugin/no-domain-prose: TMDB status codes, compared and never shown
const UNRELEASED = new Set(['Planned', 'In Production', 'Post Production', 'Rumored', 'Pilot']);

export function isFinishedSeries(status: string | null | undefined): boolean {
  return ENDED.has(status ?? '');
}

export function releaseLine(details: MediaDetails, now: Date): ReleaseLine | null {
  if (details.mediaType === 'movie') return movieLine(details, now);
  return tvLine(details, now);
}

function movieLine(details: MediaDetails, now: Date): ReleaseLine | null {
  const date = details.releaseDate;
  if (!date) {
    return UNRELEASED.has(details.status ?? '') ? { kind: 'unannounced', upcoming: true } : null;
  }
  const d = daysUntil(date, now);
  if (d > 0) return { kind: 'releasesOn', date, upcoming: true };
  if (d === 0) return { kind: 'releasesToday', upcoming: true };
  return { kind: 'releasedOn', date, upcoming: false };
}

function tvLine(details: MediaDetails, now: Date): ReleaseLine | null {
  const next = details.nextEpisodeToAir;
  const last = details.lastEpisodeToAir;
  const lastDate = last?.airDate ?? details.lastAirDate ?? null;
  const status = details.status ?? '';

  if (next?.airDate) {
    if (!last) return { kind: 'premiere', date: next.airDate, upcoming: true };
    if (next.seasonNumber > last.seasonNumber) {
      return { kind: 'returns', date: next.airDate, season: next.seasonNumber, upcoming: true };
    }
    return {
      kind: 'nextEpisode',
      date: next.airDate,
      season: next.seasonNumber,
      episode: next.episodeNumber,
      upcoming: true,
    };
  }

  if (ENDED.has(status)) {
    if (status === 'Canceled') {
      return lastDate
        ? { kind: 'canceledLastEpisodeOn', date: lastDate, upcoming: false }
        : { kind: 'canceled', upcoming: false };
    }
    return lastDate
      ? { kind: 'endedLastEpisodeOn', date: lastDate, upcoming: false }
      : { kind: 'ended', upcoming: false };
  }

  // biome-ignore lint/plugin/no-domain-prose: a TMDB status code, compared and never shown
  if (status === 'Returning Series') {
    return lastDate
      ? { kind: 'undatedReturnLastEpisodeOn', date: lastDate, upcoming: false }
      : { kind: 'undatedReturn', upcoming: false };
  }

  if (UNRELEASED.has(status)) {
    const premiere = details.releaseDate;
    if (premiere && daysUntil(premiere, now) > 0) {
      return { kind: 'premiere', date: premiere, upcoming: true };
    }
    return { kind: 'premiereUnannounced', upcoming: true };
  }

  return lastDate ? { kind: 'lastEpisodeOn', date: lastDate, upcoming: false } : null;
}
