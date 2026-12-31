import type { HomeRow, MarkRef } from '@watchline/domain';

export interface MarkTarget {
  mediaId: string;
  entryId: string;
  title: string;
  episode?: MarkRef;
}

const ROW_ATTRIBUTE = 'data-mark-row';

export const titleRow = (mediaId: string) => ({ [ROW_ATTRIBUTE]: mediaId });

export const ROW_SELECTOR = `[${ROW_ATTRIBUTE}]`;

export const rowIdOf = (element: Element) => element.getAttribute(ROW_ATTRIBUTE);

export function markTargetOf(row: HomeRow): MarkTarget | null {
  const { mediaId, entryId, title, episode } = row;
  if (row.check === 'episode' && episode) return { mediaId, entryId, title, episode };
  if (row.check === 'movie') return { mediaId, entryId, title };
  return null;
}
