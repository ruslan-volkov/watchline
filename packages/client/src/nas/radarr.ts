import * as Effect from 'effect/Effect';
import * as Schema from 'effect/Schema';
import { ArrError, arrRequest, arrSend, Lookup, QueueItem, resolveTargets } from './arrHttp';
import type { ArrConfig } from './arrConfig';
import { type DownloadState, NONE, stateFromQueueItem } from '@watchline/domain';

export type RequestResult = 'requested' | 'already-downloaded';

const RadarrMovie = Schema.Struct({
  id: Schema.Number,
  hasFile: Schema.Boolean,
  monitored: Schema.Boolean,
});

const findMovie = (config: ArrConfig, tmdbId: number) =>
  arrRequest(config, `/movie?tmdbId=${tmdbId}`, Schema.Array(RadarrMovie)).pipe(
    Effect.map(([movie]) => movie),
  );

/**
 * Ask Radarr to get a movie: add it if it is new, then search. A movie already
 * on the NAS is left alone. `profileId` overrides the default quality profile,
 * for this movie from now on.
 */
export const requestMovie = (
  config: ArrConfig,
  tmdbId: number,
  profileId?: number,
): Promise<RequestResult> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const { qualityProfileId, rootFolderPath } = yield* resolveTargets(config, profileId);
      const existing = yield* findMovie(config, tmdbId);

      if (existing) {
        if (existing.hasFile) return 'already-downloaded';
        yield* arrSend(config, '/movie/editor', {
          method: 'PUT',
          body: {
            movieIds: [existing.id],
            monitored: true,
            ...(profileId !== undefined ? { qualityProfileId } : null),
          },
        });
        yield* arrSend(config, '/command', {
          method: 'POST',
          body: { name: 'MoviesSearch', movieIds: [existing.id] },
        });
        return 'requested';
      }

      // Add the way the Radarr UI does: take what its own lookup returns and fill in
      // where it goes. Radarr starts the search itself once it is added.
      const [found] = yield* arrRequest(config, `/movie/lookup?term=tmdb:${tmdbId}`, Lookup);
      if (!found) return yield* Effect.fail(new ArrError('http', 404));
      yield* arrSend(config, '/movie', {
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
    }),
  );

export const getMovieState = (config: ArrConfig, tmdbId: number): Promise<DownloadState> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const movie = yield* findMovie(config, tmdbId);
      if (!movie) return NONE;
      if (movie.hasFile) return { kind: 'downloaded' };
      const [queued] = yield* arrRequest(
        config,
        `/queue/details?movieId=${movie.id}`,
        Schema.Array(QueueItem),
      );
      if (queued) return stateFromQueueItem(queued);
      return movie.monitored ? { kind: 'wanted' } : NONE;
    }),
  );
