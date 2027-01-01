import type { MarkRef } from './seriesProgress';

export const marks = (...refs: [number, number][]): MarkRef[] =>
  refs.map(([seasonNumber, episodeNumber]) => ({ seasonNumber, episodeNumber }));
