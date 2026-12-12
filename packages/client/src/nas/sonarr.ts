import * as Effect from 'effect/Effect';
import * as Schedule from 'effect/Schedule';
import * as Schema from 'effect/Schema';
import { ArrError, arrRequest, arrSend, Lookup, QueueItem, resolveTargets } from './arrHttp';
import type { ArrConfig } from './arrConfig';
import type { RequestResult } from './radarr';
import { type DownloadState, episodeStateKey, NONE, stateFromQueueItem } from '@watchline/domain';

/** What to download: the whole series, one season, or one episode. */
export type SeriesScope =
  | { type: 'series' }
  | { type: 'season'; seasonNumber: number }
  | { type: 'episode'; seasonNumber: number; episodeNumber: number };

const SonarrSeries = Schema.Struct({ id: Schema.Number });

const SonarrEpisode = Schema.Struct({
  id: Schema.Number,
  seasonNumber: Schema.Number,
  episodeNumber: Schema.Number,
  monitored: Schema.Boolean,
  hasFile: Schema.Boolean,
});

type SonarrEpisode = typeof SonarrEpisode.Type;

const SonarrQueueItem = Schema.Struct({
  ...QueueItem.fields,
  episodeId: Schema.optionalKey(Schema.Number),
});

const findSeries = (config: ArrConfig, tvdbId: number) =>
  arrRequest(config, `/series?tvdbId=${tvdbId}`, Schema.Array(SonarrSeries)).pipe(
    Effect.map(([series]) => series),
  );

const episodesOf = (config: ArrConfig, seriesId: number) =>
  arrRequest(config, `/episode?seriesId=${seriesId}`, Schema.Array(SonarrEpisode));

/**
 * The series in Sonarr, added with nothing monitored if it is new — so that
 * asking for one episode does not make Sonarr go and fetch all the others.
 */
const ensureSeries = Effect.fnUntraced(function* (
  config: ArrConfig,
  tvdbId: number,
  profileId?: number,
) {
  const { qualityProfileId, rootFolderPath } = yield* resolveTargets(config, profileId);
  const existing = yield* findSeries(config, tvdbId);
  if (existing) {
    if (profileId !== undefined) {
      yield* arrSend(config, '/series/editor', {
        method: 'PUT',
        body: { seriesIds: [existing.id], qualityProfileId },
      });
    }
    return existing;
  }

  const [found] = yield* arrRequest(config, `/series/lookup?term=tvdb:${tvdbId}`, Lookup);
  if (!found) return yield* Effect.fail(new ArrError('http', 404));
  return yield* arrRequest(config, '/series', SonarrSeries, {
    method: 'POST',
    body: {
      ...found,
      qualityProfileId,
      rootFolderPath,
      monitored: true,
      seasonFolder: true,
      addOptions: {
        monitor: 'none',
        searchForMissingEpisodes: false,
        searchForCutoffUnmetEpisodes: false,
      },
    },
  });
});

const EPISODES_POLL_MS = 1_500;
const EPISODES_POLL_TRIES = 10;

/** A series just added has no episodes until Sonarr's first refresh finishes. */
const waitForEpisodes = (config: ArrConfig, seriesId: number) =>
  episodesOf(config, seriesId).pipe(
    Effect.filterOrFail(
      (episodes) => episodes.length > 0,
      () => new ArrError('not-ready'),
    ),
    Effect.retry({
      schedule: Schedule.spaced(EPISODES_POLL_MS),
      times: EPISODES_POLL_TRIES - 1,
      while: (error) => error.kind === 'not-ready',
    }),
  );

function inScope(episode: SonarrEpisode, scope: SeriesScope): boolean {
  switch (scope.type) {
    case 'series':
      return episode.seasonNumber > 0;
    case 'season':
      return episode.seasonNumber === scope.seasonNumber;
    case 'episode':
      return (
        episode.seasonNumber === scope.seasonNumber && episode.episodeNumber === scope.episodeNumber
      );
  }
}

/**
 * Ask Sonarr for a series, a season or an episode: make sure the series exists,
 * monitor what is asked for and search for it. Specials (season 0) are only
 * downloaded when asked for by episode.
 */
export const requestSeries = (
  config: ArrConfig,
  tvdbId: number,
  scope: SeriesScope,
  profileId?: number,
): Promise<RequestResult> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const series = yield* ensureSeries(config, tvdbId, profileId);
      const episodes = (yield* waitForEpisodes(config, series.id)).filter((e) => inScope(e, scope));
      if (episodes.length === 0) return yield* Effect.fail(new ArrError('not-ready'));

      const missing = episodes.filter((e) => !e.hasFile);
      if (missing.length === 0) return 'already-downloaded';

      yield* arrSend(config, '/episode/monitor', {
        method: 'PUT',
        body: { episodeIds: missing.map((e) => e.id), monitored: true },
      });
      const command =
        scope.type === 'series'
          ? { name: 'SeriesSearch', seriesId: series.id }
          : scope.type === 'season'
            ? { name: 'SeasonSearch', seriesId: series.id, seasonNumber: scope.seasonNumber }
            : { name: 'EpisodeSearch', episodeIds: [missing[0].id] };
      yield* arrSend(config, '/command', { method: 'POST', body: command });
      return 'requested';
    }),
  );

/** Per-episode state, keyed by `episodeStateKey`; null when Sonarr does not know the series. */
export const getSeriesStates = (
  config: ArrConfig,
  tvdbId: number,
): Promise<Record<string, DownloadState> | null> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const series = yield* findSeries(config, tvdbId);
      if (!series) return null;

      const [episodes, queue] = yield* Effect.all(
        [
          episodesOf(config, series.id),
          arrRequest(config, `/queue/details?seriesId=${series.id}`, Schema.Array(SonarrQueueItem)),
        ],
        { concurrency: 'unbounded' },
      );
      const queued = new Map(queue.map((item) => [item.episodeId, item]));

      const states: Record<string, DownloadState> = {};
      for (const e of episodes) {
        const inQueue = queued.get(e.id);
        states[episodeStateKey(e.seasonNumber, e.episodeNumber)] = e.hasFile
          ? { kind: 'downloaded' }
          : inQueue
            ? stateFromQueueItem(inQueue)
            : e.monitored
              ? { kind: 'wanted' }
              : NONE;
      }
      return states;
    }),
  );
