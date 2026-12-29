// PROTOTYPE, throwaway: issue #458, the structure of the web app on a desktop.
// Three structures of Home, the list pages and Media, switchable via `?variant=A|B|C`. Each runs in
// an iframe, so the phone view is a real 390px page and the switcher never covers the design.
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

import '../index.css';
import { type Nav, NavContext, type Place } from './parts';
import { store } from './store';
import { VariantA } from './VariantA';
import { VariantB } from './VariantB';
import { HomeDPlain, HomeE, HomeF, HomeG, HomeH, HomeI, HomeJ } from './Homes';
import { OneList, VariantC } from './VariantC';

const variants = {
  A: { name: 'Two pages, tables', Variant: VariantA },
  B: { name: 'Two pages, posters', Variant: VariantB },
  C: { name: 'One Lists page with views', Variant: VariantC },
  D: { name: 'Timeline, Catch-up at side', Variant: () => <OneList home={HomeDPlain} /> },
  E: { name: 'Time columns, small strip', Variant: () => <OneList home={HomeE} /> },
  F: { name: 'Poster row, Catch-up closed', Variant: () => <OneList home={HomeF} /> },
  G: { name: 'Month: shelves', Variant: () => <OneList home={HomeG} /> },
  H: { name: 'Month: poster calendar', Variant: () => <OneList home={HomeH} /> },
  I: { name: 'Month: year line', Variant: () => <OneList home={HomeI} /> },
  J: { name: 'The pick', Variant: () => <OneList home={HomeJ} /> },
};
type Key = keyof typeof variants;
/** J is the pick; arrows also step through G to I; A to F stay at `?variant=`. */
const keys = Object.keys(variants) as Key[];
const round3: Key[] = ['J', 'G', 'H', 'I'];

interface Shown extends Place {
  variant: Key;
  dark: boolean;
  confirmRemove: boolean;
  fresh: boolean;
}
const params = new URLSearchParams(location.search);
const own = ['variant', 'page', 'dark', 'confirm', 'new', 'width', 'framed'];
if (![...params].length) params.set('view', 'month');
const initial: Shown = {
  variant: keys.find((k) => k === params.get('variant')) ?? 'J',
  page: params.get('page') ?? 'home',
  q: Object.fromEntries([...params].filter(([key]) => !own.includes(key))),
  dark: params.has('dark'),
  confirmRemove: params.has('confirm'),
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
    ...(s.confirmRemove ? { confirm: '1' } : {}),
    ...(s.fresh ? { new: '1' } : {}),
    ...extra,
  })}`;
/** The address the real app would have. */
const realAddress = ({ page, q }: Place) => {
  const { id, ...rest } = filled(q);
  const query = new URLSearchParams(rest).toString();
  return `${page === 'home' ? '/' : page === 'media' ? `/media/${id ?? ''}` : `/${page}`}${query ? `?${query}` : ''}`;
};
const oneList = (variant: Key) => variant !== 'A' && variant !== 'B';
/** C has one list page where A and B have two. */
const inVariant = (s: Shown, variant: Key): Shown => {
  const isList = ['lists', 'watchlist', 'library'].includes(s.page);
  if (!isList || oneList(variant) === oneList(s.variant)) return { ...s, variant };
  return oneList(variant)
    ? { ...s, variant, page: 'lists', q: { list: s.page === 'library' ? 'all' : 'now' } }
    : {
        ...s,
        variant,
        page: ['now', 'plan', undefined].includes(s.q.list) ? 'watchlist' : 'library',
        q: {},
      };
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
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page or structure starts at the top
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
      go: (page, q = {}) => move({ page, q }),
      set: (q) => move({ page: shown.page, q: { ...shown.q, ...q } }),
      toast: (text, undo) => setToast({ text, undo }),
    };
  }, [shown]);
  const { Variant } = variants[shown.variant];
  return (
    <NavContext value={nav}>
      <div className="min-h-dvh pb-14 min-[900px]:pb-0">
        <Variant key={shown.variant} />
        <footer className="mx-auto max-w-6xl px-screenPadding py-lg text-sm text-textSecondary underline">
          Privacy policy
        </footer>
      </div>
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-md min-[900px]:bottom-6"
      >
        {toast ? (
          <div className="pointer-events-auto flex items-center gap-lg rounded bg-textPrimary px-lg py-md text-sm font-semibold text-bg shadow-lg">
            {toast.text}
            {toast.undo ? (
              <button
                type="button"
                onClick={() => {
                  toast.undo?.();
                  setToast(null);
                }}
                className="cursor-pointer underline"
              >
                Undo
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </NavContext>
  );
}

function Shell() {
  const [shown, setShown] = useState(initial);
  const [phone, setPhone] = useState(params.get('width') === 'phone');
  const frame = useRef<HTMLIFrameElement>(null);
  const [firstAddress] = useState(() => addressOf(initial, { framed: '1' }));
  const step = useCallback((by: number) => {
    setShown((s) =>
      inVariant(
        s,
        round3[(Math.max(0, round3.indexOf(s.variant)) + by + round3.length) % round3.length],
      ),
    );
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
    <button
      type="button"
      aria-pressed={on}
      onClick={flip}
      className={`cursor-pointer rounded-full px-3 py-1 ${on ? 'bg-white text-black' : 'text-white/80 hover:bg-white/15'}`}
    >
      {name}
    </button>
  );
  return (
    <div className="flex h-dvh flex-col bg-neutral-700">
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 bg-black px-4 py-1.5 text-sm font-semibold text-white">
        <div className="flex items-center">
          {knob('←', false, () => step(-1))}
          <span className="w-60 text-center">
            {shown.variant} · {variants[shown.variant].name}
          </span>
          {knob('→', false, () => step(1))}
        </div>
        <code className="w-72 truncate rounded bg-white/10 px-2 py-1 font-normal">
          {realAddress(shown)}
        </code>
        <div className="flex">
          {knob('phone', phone, () => setPhone(!phone))}
          {knob('dark', shown.dark, () => setShown({ ...shown, dark: !shown.dark }))}
          {knob('new person', shown.fresh, () => setShown({ ...shown, fresh: !shown.fresh }))}
          {knob('Remove asks first', shown.confirmRemove, () =>
            setShown({ ...shown, confirmRemove: !shown.confirmRemove }),
          )}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <iframe
          ref={frame}
          title="Prototype"
          src={firstAddress}
          onLoad={(e) => e.currentTarget.contentWindow?.postMessage({ shown }, location.origin)}
          className={`h-full bg-bg ${phone ? 'max-h-[844px] w-[390px]' : 'w-full'}`}
        />
      </div>
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('No #root element.');
createRoot(root).render(<StrictMode>{params.has('framed') ? <Framed /> : <Shell />}</StrictMode>);
