import type { MarkRef } from './seriesProgress';

/** Why the database refused a Mark or an Unmark (0025, mark_episodes / unmark_episodes). */
export type MarkErrorKind = 'not_synced' | 'not_in_catalogue' | 'not_aired' | 'entry_not_found';

const KINDS: readonly string[] = ['not_synced', 'not_in_catalogue', 'not_aired', 'entry_not_found'];

export class MarkError extends Error {
  constructor(
    readonly kind: MarkErrorKind,
    /** The refused Episodes, for not_in_catalogue and not_aired. */
    readonly episodes: MarkRef[],
  ) {
    super(kind);
    this.name = 'MarkError';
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
export function toMarkError<E extends DatabaseError>(error: E): MarkError | E {
  if (!KINDS.includes(error.message)) return error;
  return new MarkError(error.message as MarkErrorKind, refusedEpisodes(error.details));
}

const label = (episodes: MarkRef[]) =>
  episodes.map((e) => `S${e.seasonNumber}E${e.episodeNumber}`).join(', ');

/** What to tell the user when a Mark or an Unmark was rolled back. */
export function markErrorMessage(error: unknown): string {
  if (error instanceof MarkError) {
    switch (error.kind) {
      case 'not_aired':
        return error.episodes.length > 1
          ? `${label(error.episodes)} ne sont pas encore diffusés.`
          : `${label(error.episodes)} n’est pas encore diffusé.`;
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
