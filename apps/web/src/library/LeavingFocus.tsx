import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import { focusAfterMark, type MarkFocus } from '../mark/focusAfterMark';

interface Keeper {
  keep(element: HTMLElement): void;
  left(element: HTMLElement): void;
}

const Context = createContext<Keeper | null>(null);

export function LeavingFocus({ children }: { children: ReactNode }) {
  const kept = useRef<MarkFocus | null>(null);
  const shown = useRef(true);
  useLayoutEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  const keeper = useMemo<Keeper>(
    () => ({
      keep(element) {
        kept.current = focusAfterMark(element);
      },
      left(element) {
        const mine = kept.current;
        if (mine?.check !== element) return;
        kept.current = null;
        queueMicrotask(() => {
          if (shown.current) mine.restore();
        });
      },
    }),
    [],
  );
  return <Context.Provider value={keeper}>{children}</Context.Provider>;
}

export function useLeavingFocus(): (element: HTMLElement | null) => void {
  const keeper = useContext(Context);
  if (!keeper) throw new Error('A Library action needs <LeavingFocus> around it');
  const mine = useRef<HTMLElement | null>(null);
  useLayoutEffect(
    () => () => {
      if (mine.current) keeper.left(mine.current);
    },
    [keeper],
  );
  return useCallback(
    (element) => {
      if (!element) return;
      mine.current = element;
      keeper.keep(element);
    },
    [keeper],
  );
}
