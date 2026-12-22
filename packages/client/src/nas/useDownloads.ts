import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { mediaKeys } from '../media/mediaKeys';
import { fetchQualityProfiles, type QualityProfile } from './api';
import { ArrError } from './arrError';
import type { NasConfig } from './arrConfig';
import { DownloadError } from './downloadError';
import { nasKeys } from './nasKeys';
import { getMovieState, type RequestResult, requestMovie } from './radarr';
import { getSeriesStates, requestSeries, type SeriesScope } from './sonarr';
import { useAnalytics, useCatalogue } from '../clientContext';
import {
  type DownloadState,
  isInFlight,
  type MediaType,
  NONE,
  stateOfEpisodes,
} from '@watchline/domain';

export type DownloadScope = { type: 'movie' } | SeriesScope;

export type ProfileChoice =
  | { kind: 'profile'; id: number }
  | { kind: 'default' }
  | { kind: 'cancel' };

export type ChooseProfile = (choice: {
  profiles: QualityProfile[];
  defaultId: number | null;
}) => Promise<ProfileChoice>;

export type DownloadOutcome = { kind: 'requested'; result: RequestResult } | { kind: 'cancelled' };

const IN_FLIGHT_POLL_MS = 10_000;

export function useDownloads(tmdbId: number, mediaType: MediaType, config: NasConfig) {
  const qc = useQueryClient();
  const track = useAnalytics();
  const catalogue = useCatalogue();
  const [pending, setPending] = useState(false);

  const isMovie = mediaType === 'movie';
  const service = isMovie ? 'radarr' : 'sonarr';
  const serviceConfig = config[service];
  const enabled = !!serviceConfig;

  const tvdb = useQuery({
    queryKey: mediaKeys.tvdbId(tmdbId),
    queryFn: () => catalogue.getTvdbId(tmdbId),
    enabled: enabled && !isMovie,
    staleTime: Infinity,
  });
  const tvdbId = tvdb.data ?? null;

  // A NAS out of reach (away from home) fails once and shows no state, rather
  // than retrying a request that takes seconds to time out.
  const movieState = useQuery({
    queryKey: nasKeys.movie(tmdbId),
    queryFn: () => {
      if (!serviceConfig) throw new DownloadError('request', service, { kind: 'not-configured' });
      return getMovieState(serviceConfig, tmdbId);
    },
    enabled: enabled && isMovie,
    retry: false,
    staleTime: 5_000,
    refetchInterval: (query) => (isInFlight(query.state.data) ? IN_FLIGHT_POLL_MS : false),
  });
  const seriesStates = useQuery({
    queryKey: nasKeys.series(tvdbId),
    queryFn: () => {
      if (!serviceConfig) throw new DownloadError('request', service, { kind: 'not-configured' });
      if (tvdbId === null) throw new DownloadError('request', service, { kind: 'no-tvdb-id' });
      return getSeriesStates(serviceConfig, tvdbId);
    },
    enabled: enabled && !isMovie && tvdbId !== null,
    retry: false,
    staleTime: 5_000,
    refetchInterval: (query) =>
      Object.values(query.state.data ?? {}).some(isInFlight) ? IN_FLIGHT_POLL_MS : false,
  });

  const stateOf = (episodes?: { seasonNumber: number; episodeNumber: number }[]): DownloadState =>
    isMovie ? (movieState.data ?? NONE) : stateOfEpisodes(seriesStates.data, episodes ?? []);

  const seriesState = (): DownloadState =>
    stateOfEpisodes(
      seriesStates.data,
      Object.keys(seriesStates.data ?? {})
        .filter((key) => !key.startsWith('0x'))
        .map((key) => {
          const [seasonNumber, episodeNumber] = key.split('x').map(Number);
          return { seasonNumber, episodeNumber };
        }),
    );

  const profileFrom = async (
    config: NonNullable<typeof serviceConfig>,
    chooseProfile: ChooseProfile,
  ): Promise<number | undefined | null> => {
    let profiles: QualityProfile[];
    try {
      profiles = await fetchQualityProfiles(config);
    } catch (e) {
      throw new DownloadError('profiles', service, { kind: 'nas', error: e });
    }
    const choice = await chooseProfile({ profiles, defaultId: config.qualityProfileId });
    if (choice.kind === 'cancel') return null;
    return choice.kind === 'profile' ? choice.id : undefined;
  };

  const request = async (
    scope: DownloadScope,
    chooseProfile?: ChooseProfile,
  ): Promise<DownloadOutcome> => {
    if (!serviceConfig) {
      if (chooseProfile) return { kind: 'cancelled' };
      throw new DownloadError('request', service, { kind: 'not-configured' });
    }
    let profileId: number | undefined;
    if (chooseProfile) {
      const picked = await profileFrom(serviceConfig, chooseProfile);
      if (picked === null) return { kind: 'cancelled' };
      profileId = picked;
    }
    setPending(true);
    try {
      let result: RequestResult;
      if (scope.type === 'movie') {
        result = await requestMovie(serviceConfig, tmdbId, profileId);
      } else {
        const id = tvdbId ?? (await catalogue.getTvdbId(tmdbId));
        if (id === null) {
          throw new DownloadError('request', service, { kind: 'no-tvdb-id' });
        }
        result = await requestSeries(serviceConfig, id, scope, profileId);
      }
      track('download_requested', {
        media_type: mediaType,
        scope: scope.type,
        tmdb_id: tmdbId,
        result: result === 'requested' ? 'requested' : 'already_downloaded',
        custom_profile: profileId !== undefined,
      });
      void qc.invalidateQueries({ queryKey: nasKeys.all });
      return { kind: 'requested', result };
    } catch (e) {
      if (e instanceof DownloadError) throw e;
      track('download_failed', {
        media_type: mediaType,
        scope: scope.type,
        reason: e instanceof ArrError ? e.kind : 'other',
      });
      throw new DownloadError('request', service, { kind: 'nas', error: e });
    } finally {
      setPending(false);
    }
  };

  return { enabled, pending, stateOf, seriesState, request };
}
