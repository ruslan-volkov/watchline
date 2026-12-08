import type { MarkRef } from './seriesProgress';

const KINDS = [
  'not_synced',
  'not_in_catalogue',
  'not_aired',
  'not_all_aired',
  'entry_not_found',
] as const;

/** Why the database refused to change an entry: a Mark or an Unmark (0025), or a Status
 *  set by hand (0028, set_status / track_media). */
export type EntryErrorKind = (typeof KINDS)[number];

const isKind = (message: string): message is EntryErrorKind =>
  (KINDS as readonly string[]).includes(message);

export class EntryError extends Error {
  constructor(
    readonly kind: EntryErrorKind,
    /** The refused Episodes for not_in_catalogue and not_aired; for not_all_aired, the
     *  Episodes that haven't Aired. */
    readonly episodes: MarkRef[],
  ) {
    super(kind);
    this.name = 'EntryError';
  }
}

interface DatabaseError {
  message: string;
  details?: string | null;
}

function refusedEpisodes(details: string | null | undefined): MarkRef[] {
  if (!details) return [];
  try {
    const list = JSON.parse(details) as { season_number: number; episode_number: number }[];
    return list.map((e) => ({ seasonNumber: e.season_number, episodeNumber: e.episode_number }));
  } catch {
    return [];
  }
}

/** The typed error for a code the database raised; any other error is returned unchanged. */
export function toEntryError<E extends DatabaseError>(error: E): EntryError | E {
  if (!isKind(error.message)) return error;
  return new EntryError(error.message, refusedEpisodes(error.details));
}

/** Why a change was refused, as a code and its values: each app words it in the User's
 *  Language (`entryError.<kind>` in @watchline/i18n). `unknown` is any other failure. */
export type EntryErrorCode =
  | { kind: 'not_synced' | 'not_in_catalogue' | 'entry_not_found' | 'unknown' }
  | {
      kind: 'not_aired' | 'not_all_aired';
      /** The refused Episodes (not_aired), or those that haven't Aired (not_all_aired). */
      episodes: MarkRef[];
      /** How many there are, for the plural. */
      count: number;
    };

/** What to tell the user when the database refused a change (and a Mark was rolled back). */
export function entryErrorCode(error: unknown): EntryErrorCode {
  if (!(error instanceof EntryError)) return { kind: 'unknown' };
  if (error.kind === 'not_aired' || error.kind === 'not_all_aired') {
    return { kind: error.kind, episodes: error.episodes, count: error.episodes.length };
  }
  return { kind: error.kind };
}
