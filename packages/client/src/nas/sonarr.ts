import { type DownloadState, episodeStateKey, NONE, stateFromQueueItem } from '@watchline/domain';
import * as v from 'valibot';

import { resolveTargets } from './api';
import type { ArrConfig } from './arrConfig';
import { ArrError } from './arrError';
import { arrFetch, arrSend } from './arrRequest';
import type { RequestResult } from './radarr';
import { EpisodeQueue, Lookup } from './replies';

export type SeriesScope =
  | { type: 'series' }
  | { type: 'season'; seasonNumber: number }
  | { type: 'episode'; seasonNumber: number; episodeNumber: number };

const SonarrSeries = v.object({ id: v.number() });
type SonarrSeries = v.InferOutput<typeof SonarrSeries>;

const SonarrEpisodes = v.array(
  v.object({
    id: v.number(),
    seasonNumber: v.number(),
    episodeNumber: v.number(),
    monitored: v.boolean(),
    hasFile: v.boolean(),
  }),
);
type SonarrEpisode = v.InferOutput<typeof SonarrEpisodes>[number];

async function findSeries(config: ArrConfig, tvdbId: number) {
  const [series] = await arrFetch(config, `/series?tvdbId=${tvdbId}`, v.array(SonarrSeries));
  return series;
}

/**
 * The series in Sonarr, added with nothing monitored if it is new — so that
 * asking for one episode does not make Sonarr go and fetch all the others.
 */
async function ensureSeries(
  config: ArrConfig,
  tvdbId: number,
  profileId?: number,
): Promise<SonarrSeries> {
  const { qualityProfileId, rootFolderPath } = resolveTargets(config, profileId);
  const existing = await findSeries(config, tvdbId);
  if (existing) {
    if (profileId !== undefined) {
      await arrSend(config, '/series/editor', {
        method: 'PUT',
        body: { seriesIds: [existing.id], qualityProfileId },
      });
    }
    return existing;
  }

  const [found] = await arrFetch(config, `/series/lookup?term=tvdb:${tvdbId}`, Lookup);
  if (!found) throw new ArrError('http', 404);
  return arrFetch(config, '/series', SonarrSeries, {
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
}

const EPISODES_POLL_MS = 1_500;
const EPISODES_POLL_TRIES = 10;

/** A series just added has no episodes until Sonarr's first refresh finishes. */
async function waitForEpisodes(config: ArrConfig, seriesId: number): Promise<SonarrEpisode[]> {
  for (let attempt = 0; attempt < EPISODES_POLL_TRIES; attempt++) {
    const episodes = await arrFetch(config, `/episode?seriesId=${seriesId}`, SonarrEpisodes);
    if (episodes.length > 0) return episodes;
    await new Promise((resolve) => setTimeout(resolve, EPISODES_POLL_MS));
  }
  throw new ArrError('not-ready');
}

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

export async function requestSeries(
  config: ArrConfig,
  tvdbId: number,
  scope: SeriesScope,
  profileId?: number,
): Promise<RequestResult> {
  const series = await ensureSeries(config, tvdbId, profileId);
  const episodes = (await waitForEpisodes(config, series.id)).filter((e) => inScope(e, scope));
  if (episodes.length === 0) throw new ArrError('not-ready');

  const missing = episodes.filter((e) => !e.hasFile);
  if (missing.length === 0) return 'already-downloaded';

  await arrSend(config, '/episode/monitor', {
    method: 'PUT',
    body: { episodeIds: missing.map((e) => e.id), monitored: true },
  });
  const command =
    scope.type === 'series'
      ? { name: 'SeriesSearch', seriesId: series.id }
      : scope.type === 'season'
        ? { name: 'SeasonSearch', seriesId: series.id, seasonNumber: scope.seasonNumber }
        : { name: 'EpisodeSearch', episodeIds: [missing[0].id] };
  await arrSend(config, '/command', { method: 'POST', body: command });
  return 'requested';
}

export async function getSeriesStates(
  config: ArrConfig,
  tvdbId: number,
): Promise<Record<string, DownloadState> | null> {
  const series = await findSeries(config, tvdbId);
  if (!series) return null;

  const [episodes, queue] = await Promise.all([
    arrFetch(config, `/episode?seriesId=${series.id}`, SonarrEpisodes),
    arrFetch(config, `/queue/details?seriesId=${series.id}`, EpisodeQueue),
  ]);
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
}
