import { daysUntil } from '../time/timeGrouping';
import type { MediaDetails } from './types';

/** What the release line says, as a code and its values: each app words it in the User's
 *  Language (`release.<kind>` in @watchline/i18n). Dates are calendar days (YYYY-MM-DD). */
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
  /** Still to come — worth drawing the eye. Past and finished titles stay quiet. */
  upcoming: boolean;
};

/** TMDB ships these in English whatever the request language. */
const ENDED = new Set(['Ended', 'Canceled']);
const UNRELEASED = new Set(['Planned', 'In Production', 'Post Production', 'Rumored', 'Pilot']);

/** True when TMDB considers the series finished — over, not merely paused. */
export function isFinishedSeries(status: string | null | undefined): boolean {
  return ENDED.has(status ?? '');
}

/**
 * One line about where a title stands in its release life: when a movie came or
 * is coming out, when a series returns, and whether it is over for good.
 * Returns null when TMDB tells us nothing useful.
 */
export function releaseLine(details: MediaDetails, now: Date): ReleaseLine | null {
  if (details.mediaType === 'movie') return movieLine(details, now);
  return tvLine(details, now);
}

function movieLine(details: MediaDetails, now: Date): ReleaseLine | null {
  const date = details.releaseDate;
  if (!date) {
    // Announced but unscheduled — say so rather than showing nothing.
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

  // A dated next episode is the most useful thing we can say.
  if (next?.airDate) {
    // Nothing aired yet: this is the series' own premiere, not a comeback.
    if (!last) return { kind: 'premiere', date: next.airDate, upcoming: true };
    // A jump in season number means it is coming back, not merely continuing.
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

  // Still running but nothing scheduled yet: the useful fact is how long it has
  // been quiet, so lead with the last episode.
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
