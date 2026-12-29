// PROTOTYPE, throwaway: issue #465, where the web app's page links sit.
// Eight setups, switchable via `?variant=1..8`. The setup runs in an iframe, so the phone view is a
// real 390px page and the switcher never covers the design.
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

import '../index.css';
import type { Page } from './data';
import { FeedbackPanel, type Nav, NavContext } from './parts';
import { setups } from './setups';

interface Shown {
  variant: number;
  page: Page;
  query: string;
  guest: boolean;
  dark: boolean;
}
type View = 'desktop' | 'phone' | 'both';

const params = new URLSearchParams(location.search);
const initial: Shown = {
  variant: Math.min(setups.length, Math.max(1, Number(params.get('variant')) || 1)),
  page: (params.get('page') as Page) ?? 'home',
  query: params.get('q') ?? '',
  guest: params.has('guest'),
  dark: params.has('dark'),
};

const addressOf = (shown: Shown, extra: Record<string, string>) =>
  `?${new URLSearchParams({
    variant: String(shown.variant),
    page: shown.page,
    ...(shown.query ? { q: shown.query } : {}),
    ...(shown.guest ? { guest: '' } : {}),
    ...(shown.dark ? { dark: '' } : {}),
    ...extra,
  })}`;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input, textarea, [contenteditable]');

/** Inside the iframe: one setup, telling the shell where the person went. */
function Framed() {
  const [shown, setShown] = useState(initial);
  const [feedback, setFeedback] = useState(false);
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
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page or setup starts at the top
  useEffect(() => void window.scrollTo(0, 0), [shown.page, shown.variant]);

  const nav = useMemo<Nav>(() => {
    const move = (change: Partial<Shown>) => {
      setShown((s) => ({ ...s, ...change }));
      parent.postMessage({ change }, location.origin);
    };
    return {
      ...shown,
      go: (page) => move({ page, query: '' }),
      search: (query) => move({ page: 'search', query }),
      openFeedback: () => setFeedback(true),
    };
  }, [shown]);
  const closeFeedback = useCallback(() => setFeedback(false), []);

  const { Setup } = setups[shown.variant - 1];
  return (
    <NavContext value={nav}>
      <div className="min-h-dvh">
        <Setup key={shown.variant} />
      </div>
      {feedback ? <FeedbackPanel close={closeFeedback} /> : null}
    </NavContext>
  );
}

function Shell() {
  const [shown, setShown] = useState(initial);
  const [view, setView] = useState<View>((params.get('view') as View) ?? 'desktop');
  const frames = useRef<(HTMLIFrameElement | null)[]>([]);
  const [firstAddress] = useState(() => addressOf(initial, { framed: '' }));

  const step = useCallback((by: number) => {
    setShown((s) => ({
      ...s,
      variant: ((s.variant - 1 + by + setups.length) % setups.length) + 1,
    }));
  }, []);

  useEffect(() => {
    history.replaceState(null, '', addressOf(shown, view === 'desktop' ? {} : { view }));
    for (const frame of frames.current)
      frame?.contentWindow?.postMessage({ shown }, location.origin);
  }, [shown, view]);

  useEffect(() => {
    const press = (key: string) => {
      if (key === 'ArrowLeft') step(-1);
      if (key === 'ArrowRight') step(1);
      const number = Number(key);
      if (number >= 1 && number <= setups.length) setShown((s) => ({ ...s, variant: number }));
    };
    const onKey = (event: KeyboardEvent) => {
      if (!isTyping(event.target)) press(event.key);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin) return;
      const change: Partial<Shown> | undefined = event.data?.change;
      if (change) setShown((s) => ({ ...s, ...change }));
      if (event.data?.key) press(event.data.key);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
    };
  }, [step]);

  const button = (on: boolean) =>
    `cursor-pointer rounded-full px-3 py-1 ${on ? 'bg-white text-black' : 'text-white/80 hover:bg-white/15'}`;
  const frame = (index: number, title: string, className: string) => (
    <iframe
      key={title}
      ref={(element) => {
        frames.current[index] = element;
      }}
      title={title}
      src={firstAddress}
      onLoad={(event) => event.currentTarget.contentWindow?.postMessage({ shown }, location.origin)}
      className={`h-full bg-bg ${className}`}
    />
  );

  return (
    <div className="flex h-dvh flex-col bg-neutral-700">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 bg-black px-4 py-1.5 text-sm font-semibold text-white">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous setup"
            onClick={() => step(-1)}
            className={button(false)}
          >
            ←
          </button>
          <span className="w-64 text-center">
            {shown.variant}/8 {setups[shown.variant - 1].name}
          </span>
          <button
            type="button"
            aria-label="Next setup"
            onClick={() => step(1)}
            className={button(false)}
          >
            →
          </button>
        </div>
        <div className="flex gap-1">
          {(['desktop', 'phone', 'both'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={button(view === v)}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            aria-pressed={shown.guest}
            onClick={() => setShown({ ...shown, guest: !shown.guest })}
            className={button(shown.guest)}
          >
            guest
          </button>
          <button
            type="button"
            aria-pressed={shown.dark}
            onClick={() => setShown({ ...shown, dark: !shown.dark })}
            className={button(shown.dark)}
          >
            dark
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-4">
        {view !== 'phone' ? frame(0, 'Desktop', 'min-w-0 flex-1') : null}
        {view !== 'desktop' ? frame(1, 'Phone', 'max-h-[844px] w-[390px] shrink-0') : null}
      </div>
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('No #root element.');
createRoot(root).render(<StrictMode>{params.has('framed') ? <Framed /> : <Shell />}</StrictMode>);
