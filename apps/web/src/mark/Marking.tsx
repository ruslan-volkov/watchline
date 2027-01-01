import { createContext, type ReactNode, useContext, useMemo, useRef, useState } from 'react';

import {
  type EntryChange,
  type Surface,
  useEntryMutations,
  useMarkEpisodes,
  useTrack,
  useWatchEntries,
} from '@watchline/client';
import { EntryError, justCompleted } from '@watchline/domain';
import { RatingDialog } from '../media/RatingDialog';
import { toasts } from '../toast/appToasts';
import { focusAfterMark, type MarkFocus } from './focusAfterMark';
import type { MarkTarget } from './markTarget';
import { undoMark } from './undoMark';

interface MarkingContext {
  mark(target: MarkTarget, check: HTMLElement): void;
  left(check: HTMLElement): void;
}

const Context = createContext<MarkingContext | null>(null);

interface RatingOffer {
  change: EntryChange;
  title: string;
  afterwards: () => void;
}

export function Marking({ surface, children }: { surface: Surface; children: ReactNode }) {
  const episodes = useMarkEpisodes();
  const { setStatus } = useTrack(surface);
  const { update, remove } = useEntryMutations(surface);
  const entries = useWatchEntries();
  const [offer, setOffer] = useState<RatingOffer | null>(null);
  const offered = entries.data?.find((entry) => entry.id === offer?.change.entry.id);
  const focus = useRef<MarkFocus | null>(null);

  const actions = useRef({ episodes, setStatus, remove });
  actions.current = { episodes, setStatus, remove };

  const context = useMemo<MarkingContext>(
    () => ({
      mark(target, check) {
        const kept = focusAfterMark(check);
        focus.current = kept;
        const { mediaId, entryId, episode } = target;
        const marked = episode ? [episode] : [];
        const { episodes: e, setStatus: set, remove: r } = actions.current;
        const saved = episode
          ? e.mark({ mediaId, entryId, episodes: marked, mode: 'next' })
          : set({ mediaId, status: 'completed' });
        saved.then(
          (change) => {
            const toast = () =>
              toasts.marked(target, () => {
                undoMark(change, marked, {
                  unmark: (refs) => e.unmark({ mediaId, entryId, episodes: refs }),
                  setStatus: (status) => set({ mediaId, status }),
                  remove: (id) => r.mutateAsync(id),
                }).catch(toasts.undoFailed);
              });
            kept.restore();
            if (justCompleted(change)) setOffer({ change, title: target.title, afterwards: toast });
            else toast();
          },
          (error: unknown) => {
            if (error instanceof EntryError) toasts.refused(error);
          },
        );
      },
      left(check) {
        const kept = focus.current;
        if (kept?.check === check) queueMicrotask(() => kept.restore());
      },
    }),
    [],
  );

  const close = () => {
    offer?.afterwards();
    setOffer(null);
  };

  return (
    <Context.Provider value={context}>
      {children}
      {offer ? (
        <RatingDialog
          key={offer.change.entry.id}
          open
          title={offer.title}
          initialRating={offered?.rating ?? offer.change.entry.rating}
          initialNotes={offered?.notes ?? null}
          finalFocus={() => focus.current?.target() ?? null}
          onSave={(rating, notes) =>
            update
              .mutateAsync({ entryId: offer.change.entry.id, patch: { rating, notes } })
              .then(close, () => undefined)
          }
          onClose={close}
        />
      ) : null}
    </Context.Provider>
  );
}

export function useMarking(): MarkingContext {
  const context = useContext(Context);
  if (!context) throw new Error('A round Mark needs <Marking> around it');
  return context;
}
