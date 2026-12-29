// PROTOTYPE, throwaway: issue #459, the visual directions of the web app.
// The same pages (Home, Lists, Media, Media Search) in the current brand and in other looks,
// switchable via `?variant=`. Each runs in an iframe, so the phone view is a real 390px page and the
// switcher never covers the design. Run `npm run prototype:visual` in apps/web.
import {
  type ComponentType,
  lazy,
  StrictMode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createRoot } from 'react-dom/client';

import '../index.css';
import './shell.css';
import { type Nav, NavContext, type Place, store } from './kit';

const direction = (name: string, load: () => Promise<{ default: ComponentType }>) => ({
  name,
  Direction: lazy(load),
});
/** Each direction is loaded only when shown, so one that is broken doesn't stop the others. */
const directions = {
  A: direction('Current brand', () => import('./directions/control')),
  B: direction('Marquee', () => import('./directions/marquee')),
  C: direction('Programme', () => import('./directions/programme')),
  D: direction('Orbit', () => import('./directions/orbit')),
  E: direction('Console', () => import('./directions/console')),
  F: direction('Matinee', () => import('./directions/matinee')),
};
type Key = keyof typeof directions;
const keys = Object.keys(directions) as Key[];
const slugs: Record<Key, string> = {
  A: 'control',
  B: 'marquee',
  C: 'programme',
  D: 'orbit',
  E: 'console',
  F: 'matinee',
};

interface Shown extends Place {
  variant: Key;
  dark: boolean;
  fresh: boolean;
}
const params = new URLSearchParams(location.search);
const own = ['variant', 'page', 'dark', 'new', 'width', 'framed'];
const initial: Shown = {
  variant: keys.find((k) => k === params.get('variant')) ?? 'A',
  page: params.get('page') ?? 'home',
  q: Object.fromEntries([...params].filter(([key]) => !own.includes(key))),
  dark: params.has('dark'),
  fresh: params.has('new'),
};
const filled = (q: Record<string, string>) =>
  Object.fromEntries(Object.entries(q).filter(([, v]) => v));
const addressOf = (s: Shown, extra: Record<string, string> = {}) =>
  `?${new URLSearchParams({
    variant: s.variant,
    page: s.page,
    ...filled(s.q),
    ...(s.dark ? { dark: '1' } : {}),
    ...(s.fresh ? { new: '1' } : {}),
    ...extra,
  })}`;
/** The address the real app would have. */
const realAddress = ({ page, q }: Place) => {
  const { id, ...rest } = filled(q);
  const query = new URLSearchParams(rest).toString();
  return `${page === 'home' ? '/' : page === 'media' ? `/media/${id ?? ''}` : `/${page}`}${query ? `?${query}` : ''}`;
};
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input:not([type=checkbox]), textarea, select');

function Framed() {
  const [shown, setShown] = useState(initial);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin === location.origin && event.data?.shown) setShown(event.data.shown);
    };
    const onKey = (event: KeyboardEvent) => {
      if (!isTyping(event.target)) parent.postMessage({ key: event.key }, location.origin);
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  useEffect(() => {
    document.documentElement.className = shown.dark ? 'dark' : 'light';
  }, [shown.dark]);
  useEffect(() => (shown.fresh ? store.empty() : store.fill()), [shown.fresh]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page or direction starts at the top
  useEffect(() => void window.scrollTo(0, 0), [shown.page, shown.variant, shown.q.id]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(timer);
  }, [toast]);

  const nav = useMemo<Nav>(() => {
    const move = (place: Place) => {
      setShown((s) => ({ ...s, ...place }));
      parent.postMessage({ place }, location.origin);
    };
    return {
      ...shown,
      confirmRemove: false,
      go: (page, q = {}) => move({ page, q }),
      set: (q) => move({ page: shown.page, q: { ...shown.q, ...q } }),
      toast: (text, undo) => setToast({ text, undo }),
    };
  }, [shown]);
  const { Direction } = directions[shown.variant];
  return (
    <NavContext value={nav}>
      <div className={`dir dir-${slugs[shown.variant]}`}>
        <Suspense fallback={null}>
          <Direction key={shown.variant} />
        </Suspense>
        <div role="status" className="proto-toast-place">
          {toast ? (
            <div className="proto-toast">
              {toast.text}
              {toast.undo ? (
                <button
                  type="button"
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}
                >
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </NavContext>
  );
}

const jumps: [string, Place][] = [
  ['Home', { page: 'home', q: {} }],
  ['Month', { page: 'home', q: { view: 'month' } }],
  ['Lists', { page: 'lists', q: {} }],
  ['Everything', { page: 'lists', q: { list: 'all' } }],
  ['Series', { page: 'media', q: { id: 'severance' } }],
  ['Movie', { page: 'media', q: { id: 'past-lives' } }],
  ['Search', { page: 'search', q: {} }],
];
const samePlace = (a: Place, b: Place) =>
  a.page === b.page && JSON.stringify(filled(a.q)) === JSON.stringify(filled(b.q));

function Shell() {
  const [shown, setShown] = useState(initial);
  const [phone, setPhone] = useState(params.get('width') === 'phone');
  const frame = useRef<HTMLIFrameElement>(null);
  const [firstAddress] = useState(() => addressOf(initial, { framed: '1' }));
  const step = useCallback((by: number) => {
    setShown((s) => ({
      ...s,
      variant: keys[(keys.indexOf(s.variant) + by + keys.length) % keys.length],
    }));
  }, []);
  useEffect(() => {
    history.replaceState(null, '', addressOf(shown, phone ? { width: 'phone' } : {}));
    frame.current?.contentWindow?.postMessage({ shown }, location.origin);
  }, [shown, phone]);
  useEffect(() => {
    const press = (key: string) => {
      if (key === 'ArrowLeft') step(-1);
      if (key === 'ArrowRight') step(1);
    };
    const onKey = (event: KeyboardEvent) => !isTyping(event.target) && press(event.key);
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin) return;
      if (event.data?.place) setShown((s) => ({ ...s, ...event.data.place }));
      if (event.data?.key) press(event.data.key);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
    };
  }, [step]);
  const knob = (name: string, on: boolean, flip: () => void) => (
    <button key={name} type="button" aria-pressed={on} onClick={flip} className="proto-knob">
      {name}
    </button>
  );
  return (
    <div className="proto-shell">
      <div className="proto-bar">
        <div>
          {knob('←', false, () => step(-1))}
          {keys.map((key) =>
            knob(`${key} ${directions[key].name}`, shown.variant === key, () =>
              setShown({ ...shown, variant: key }),
            ),
          )}
          {knob('→', false, () => step(1))}
        </div>
        <div>
          {jumps.map(([name, place]) =>
            knob(name, samePlace(shown, place), () => setShown({ ...shown, ...place })),
          )}
          <code>{realAddress(shown)}</code>
          {knob('phone', phone, () => setPhone(!phone))}
          {knob('dark', shown.dark, () => setShown({ ...shown, dark: !shown.dark }))}
          {knob('new person', shown.fresh, () => setShown({ ...shown, fresh: !shown.fresh }))}
        </div>
      </div>
      <div className="proto-stage">
        <iframe
          ref={frame}
          title="Prototype"
          src={firstAddress}
          onLoad={(e) => e.currentTarget.contentWindow?.postMessage({ shown }, location.origin)}
          className={phone ? 'proto-phone' : ''}
        />
      </div>
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('No #root element.');
createRoot(root).render(<StrictMode>{params.has('framed') ? <Framed /> : <Shell />}</StrictMode>);
