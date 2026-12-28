import type { MediaType, SeriesProgressLine, WatchStatus } from '@watchline/domain';

import type { SegmentState } from '@/features/watch/pendingStatus';
import type { RowState } from '@/features/watch/pendingTracks';

const kebab = (code: string) => code.replaceAll('_', '-');

export const mediaCode = (media: { mediaType: MediaType; tmdbId: number }) =>
  `${media.mediaType}-${media.tmdbId}`;

export const storedMediaCode = (media: { media_type: MediaType; tmdb_id: number }) =>
  mediaCode({ mediaType: media.media_type, tmdbId: media.tmdb_id });

export const episodeCode = (episode: { seasonNumber: number; episodeNumber: number }) =>
  `s${episode.seasonNumber}e${episode.episodeNumber}`;

export const rowCode = (row: {
  mediaType: MediaType;
  tmdbId: number;
  episode?: { seasonNumber: number; episodeNumber: number } | null;
}) => (row.episode ? `${mediaCode(row)}-${episodeCode(row.episode)}` : mediaCode(row));

export function progressCode(line: SeriesProgressLine): string {
  const counts = `${line.watched}-${line.total}`;
  return line.kind === 'next'
    ? `next-s${line.season}e${line.episode}-${counts}`
    : `up-to-date-${counts}`;
}

export function trackCode(row: RowState, status: WatchStatus | undefined): string {
  if (row === 'pending') return 'pending';
  return row === 'tracked' && status ? kebab(status) : 'untracked';
}

export const pauseCode = (entry: { paused: boolean }) => (entry.paused ? 'paused' : 'active');

export const statusCode = (status: WatchStatus) => kebab(status);

export function segmentCode({ selected, pending, disabled }: SegmentState): string {
  if (pending) return 'pending';
  if (selected) return 'selected';
  return disabled ? 'disabled' : 'idle';
}
