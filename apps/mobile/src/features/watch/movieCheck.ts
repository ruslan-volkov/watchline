import { alertStatusNotSaved } from '@/lib/alerts';

/**
 * Sets a Movie Completed from its Home check, which filled on tap (one of the two exceptions
 * to a server-confirmed Status). Success offers the rating sheet. A refusal or a failed call
 * shows the one « Statut non enregistré » alert and rejects, so the check un-fills.
 */
export async function completeMovieFromCheck<Change>(
  complete: () => Promise<Change>,
  offerRating: (change: Change) => void,
): Promise<void> {
  let change: Change;
  try {
    change = await complete();
  } catch (error) {
    alertStatusNotSaved(error);
    throw error;
  }
  offerRating(change);
}
