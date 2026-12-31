import type { EntryChange } from '@watchline/client';
import { cascadeUndo, type MarkRef, type WatchStatus } from '@watchline/domain';

export interface UndoActions {
  unmark(episodes: MarkRef[]): Promise<EntryChange>;
  setStatus(status: WatchStatus): Promise<unknown>;
  remove(mediaId: string): Promise<unknown>;
}

export async function undoMark(
  marked: EntryChange,
  episodes: MarkRef[],
  actions: UndoActions,
): Promise<void> {
  const plan = cascadeUndo(marked.previousStatus);
  if (plan.remove) {
    await actions.remove(marked.entry.media_id);
    return;
  }
  const after = episodes.length
    ? (await actions.unmark(episodes)).entry.status
    : marked.entry.status;
  if (plan.restore !== null && plan.restore !== after) await actions.setStatus(plan.restore);
}
