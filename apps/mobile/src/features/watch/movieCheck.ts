import { alertStatusNotSaved } from '@/lib/alerts';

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
