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

const label = (episodes: MarkRef[]) =>
  episodes.map((e) => `S${e.seasonNumber}E${e.episodeNumber}`).join(', ');

/** At most three labels, then how many more. */
function shortLabel(episodes: MarkRef[]): string {
  const shown = label(episodes.slice(0, 3));
  const more = episodes.length - 3;
  return more > 0 ? `${shown} et ${more} autre${more > 1 ? 's' : ''}` : shown;
}

/** What to tell the user when the database refused a change (and a Mark was rolled back). */
export function entryErrorMessage(error: unknown): string {
  if (error instanceof EntryError) {
    switch (error.kind) {
      case 'not_aired':
        return error.episodes.length > 1
          ? `${label(error.episodes)} ne sont pas encore diffusés.`
          : `${label(error.episodes)} n’est pas encore diffusé.`;
      case 'not_all_aired': {
        const why = 'la série ne peut pas encore être marquée vue.';
        if (error.episodes.length === 0) return `Aucun épisode n’est encore diffusé : ${why}`;
        return error.episodes.length > 1
          ? `${shortLabel(error.episodes)} ne sont pas encore diffusés : ${why}`
          : `${shortLabel(error.episodes)} n’est pas encore diffusé : ${why}`;
      }
      case 'not_in_catalogue':
        return 'Cet épisode n’est plus au catalogue. Rouvre la fiche pour la mettre à jour.';
      case 'not_synced':
        return 'Les épisodes de ce titre ne sont pas encore disponibles. Réessaie dans un instant.';
      case 'entry_not_found':
        return 'Ce titre n’est plus dans ton suivi.';
    }
  }
  return 'Impossible d’enregistrer pour le moment. Réessaie dans un instant.';
}
