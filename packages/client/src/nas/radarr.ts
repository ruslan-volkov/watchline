import * as v from 'valibot';

import { ArrError, arrFetch, resolveTargets } from './api';
import type { ArrConfig } from './arrConfig';
import { LookupAsIs, QueueItems, UnreadReply } from './replies';
import { type DownloadState, NONE, stateFromQueueItem } from '@watchline/domain';

export type RequestResult = 'requested' | 'already-downloaded';

const RadarrMovies = v.array(
  v.object({ id: v.number(), hasFile: v.boolean(), monitored: v.boolean() }),
);

type RadarrMovie = v.InferOutput<typeof RadarrMovies>[number];

async function findMovie(config: ArrConfig, tmdbId: number): Promise<RadarrMovie | undefined> {
  const [movie] = await arrFetch(config, `/movie?tmdbId=${tmdbId}`, RadarrMovies);
  return movie;
}

export async function requestMovie(
  config: ArrConfig,
  tmdbId: number,
  profileId?: number,
): Promise<RequestResult> {
  const { qualityProfileId, rootFolderPath } = resolveTargets(config, profileId);
  const existing = await findMovie(config, tmdbId);

  if (existing) {
    if (existing.hasFile) return 'already-downloaded';
    await arrFetch(config, '/movie/editor', UnreadReply, {
      method: 'PUT',
      body: {
        movieIds: [existing.id],
        monitored: true,
        ...(profileId !== undefined ? { qualityProfileId } : null),
      },
    });
    await arrFetch(config, '/command', UnreadReply, {
      method: 'POST',
      body: { name: 'MoviesSearch', movieIds: [existing.id] },
    });
    return 'requested';
  }

  // Add the way the Radarr UI does: take what its own lookup returns and fill in
  // where it goes. Radarr starts the search itself once it is added.
  const [found] = await arrFetch(config, `/movie/lookup?term=tmdb:${tmdbId}`, LookupAsIs);
  if (!found) throw new ArrError('http', 404);
  await arrFetch(config, '/movie', UnreadReply, {
    method: 'POST',
    body: {
      ...found,
      qualityProfileId,
      rootFolderPath,
      monitored: true,
      minimumAvailability: 'released',
      addOptions: { searchForMovie: true },
    },
  });
  return 'requested';
}

export async function getMovieState(config: ArrConfig, tmdbId: number): Promise<DownloadState> {
  const movie = await findMovie(config, tmdbId);
  if (!movie) return NONE;
  if (movie.hasFile) return { kind: 'downloaded' };
  const [queued] = await arrFetch(config, `/queue/details?movieId=${movie.id}`, QueueItems);
  if (queued) return stateFromQueueItem(queued);
  return movie.monitored ? { kind: 'wanted' } : NONE;
}
