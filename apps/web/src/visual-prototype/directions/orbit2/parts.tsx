// PROTOTYPE, throwaway: the "orbit2" direction's own controls. Every one is a dot, a pill or a circle.
// A poster is a circle only on the spiral; everywhere a title is read off it, it keeps its 2:3 shape.
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import {
  canComplete,
  episodeAt,
  type Item,
  nextUp,
  type Status,
  statuses,
  statusNames,
  total,
  useEntry,
  useMenu,
  useNav,
} from '../../kit';

/** Custom properties for an inline style. */
export const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties;

/**
 * A colour along the logo's fading arm: 0 is the outermost dot, 1 the centre. The three stops are
 * CSS variables, so the theme and the ground under the dot pick the palette (yellow to pink on
 * aubergine, amber to pink on cream).
 */
export function fade(t: number) {
  const at = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  const middle = 3 / 7;
  return at <= middle
    ? `color-mix(in srgb, var(--fade-mid) ${Math.round((at / middle) * 100)}%, var(--fade-out))`
    : `color-mix(in srgb, var(--fade-in) ${Math.round(((at - middle) / (1 - middle)) * 100)}%, var(--fade-mid))`;
}

const paths: Record<string, ReactNode> = {
  home: (
    <>
      <path d="M4 11.200 12 4l8 7.200V19a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19z" />
      <circle cx="12" cy="14.500" r="2" />
    </>
  ),
  lists: (
    <>
      <circle cx="5" cy="6.500" r="1.600" fill="currentColor" stroke="none" />
      <circle cx="5" cy="12" r="1.600" fill="currentColor" stroke="none" />
      <circle cx="5" cy="17.500" r="1.600" fill="currentColor" stroke="none" />
      <path d="M10 6.500h10M10 12h10M10 17.500h10" />
    </>
  ),
  friends: (
    <>
      <circle cx="9" cy="8.500" r="3.200" />
      <path d="M3 19c.600-3.300 3-5 6-5s5.400 1.700 6 5" />
      <circle cx="17.200" cy="9.500" r="2.400" />
      <path d="M17.800 14.200c1.900.400 3.100 1.900 3.500 4.300" />
    </>
  ),
  recommendations: (
    <path d="m12 3.500 2.400 5.300 5.800.600-4.300 3.900 1.200 5.700-5.100-2.900L6.900 19l1.200-5.700-4.300-3.900 5.800-.600z" />
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.500" />
      <path d="m16 16 4.500 4.500" />
    </>
  ),
  feedback: (
    <>
      <path d="M5 5h14a1.500 1.500 0 0 1 1.500 1.500v8.500A1.500 1.500 0 0 1 19 16.500h-6.500L8 20v-3.500H5A1.500 1.500 0 0 1 3.500 15V6.500A1.500 1.500 0 0 1 5 5z" />
      <circle cx="8.500" cy="10.800" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="10.800" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.500" cy="10.800" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  down: <path d="m6 9.500 6 6 6-6" />,
  left: <path d="M14.500 5.500 8 12l6.500 6.500" />,
  right: <path d="M9.500 5.500 16 12l-6.500 6.500" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.900" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.900" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.900" fill="currentColor" stroke="none" />
    </>
  ),
  rows: <path d="M4 6.500h16M4 12h16M4 17.500h16" />,
  posters: (
    <>
      <rect x="4" y="4" width="6.500" height="16" rx="2" />
      <rect x="13.500" y="4" width="6.500" height="16" rx="2" />
    </>
  ),
  list: (
    <>
      <circle cx="6" cy="7" r="2" />
      <circle cx="6" cy="17" r="2" />
      <path d="M12 7h8M12 17h8" />
    </>
  ),
  month: (
    <>
      <rect x="4" y="5.500" width="16" height="14.500" rx="3" />
      <path d="M4 10.500h16M8.500 3.500v3M15.500 3.500v3" />
    </>
  ),
  pause: <path d="M9 6v12M15 6v12" />,
  play: <path d="M8 5.500v13l10.500-6.500z" />,
  remove: <path d="m6.500 6.500 11 11M17.500 6.500l-11 11" />,
  notes: <path d="M5 19.500l1-4L16.500 5a2.100 2.100 0 0 1 3 3L9 18.500zM14.500 7l3 3" />,
};
export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`o-icon ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

/** A count, as a dot. */
export function Count({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`o-count ${className}`}>{children}</span>;
}

const initials = (title: string) =>
  title
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('');

/**
 * The poster, in whatever frame the class gives it. With no picture: the title on a bright field,
 * or its initials where the frame is too small for a title (`round`, `small`).
 */
export function Poster({
  item,
  className = '',
  round = false,
  small = false,
}: {
  item: Item;
  className?: string;
  round?: boolean;
  small?: boolean;
}) {
  const shape = `${round ? 'o-poster--round' : ''} ${small ? 'o-thumb' : ''}`;
  return item.poster ? (
    <img src={item.poster} alt="" loading="lazy" className={`o-poster ${shape} ${className}`} />
  ) : (
    <span
      aria-hidden="true"
      className={`o-poster o-poster--none ${round || small ? 'o-poster--initials' : ''} ${shape} ${className}`}
    >
      <span>{round || small ? initials(item.title) : item.title}</span>
    </span>
  );
}

export function MediaLink({
  item,
  className = '',
  label,
  children,
}: {
  item: Item;
  className?: string;
  label?: string;
  children?: ReactNode;
}) {
  const { go } = useNav();
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => go('media', { id: item.id })}
      className={`o-link ${className}`}
    >
      {children ?? item.title}
    </button>
  );
}

/** One line of a `Picker`. `dot` is a Status's colour key; `why` says why it can't be chosen. */
export interface Choice<K extends string> {
  key: K;
  name: string;
  dot?: string;
  why?: string;
}

/** How long a typed letter waits for the next one before the search starts again. */
const typingPause = 600;

/**
 * The look's own dropdown, in place of a native select: a button and, when open, a list drawn as
 * every other open panel here (the More menu, the account menu). The list sits in the top layer, so
 * no card's `overflow: hidden` clips it; it opens under the button, or over it when there is more
 * room there, and slides in from the viewport's edges.
 *
 * Keys, as a select-only combobox: Enter, Space and the arrows open; arrows, Home, End and typed
 * letters move; Enter or Space chooses; Escape or Tab closes without choosing. Focus stays on the
 * button throughout. It draws the button and the list only: its caller wraps them and adds the arrow.
 */
export function Picker<K extends string>({
  label,
  labelledBy,
  value,
  choices,
  pick,
  placeholder = '',
}: {
  label?: string;
  labelledBy?: string;
  value: K | null;
  choices: Choice<K>[];
  pick: (key: K) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // The ring on the active line is for the keyboard; a pointer has its own hover.
  const [byKeys, setByKeys] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const id = useId();
  const last = choices.length - 1;
  const chosen = choices.findIndex((c) => c.key === value);
  const start = Math.max(chosen, 0);

  const show = (at = start, keys = false) => {
    setActive(at);
    setByKeys(keys);
    setOpen(true);
    // Safari doesn't focus a button it is clicked on, and the keys are read from the button.
    button.current?.focus();
  };
  const move = (at: number) => {
    setActive(Math.min(last, Math.max(0, at)));
    setByKeys(true);
  };
  const choose = (at: number) => {
    const choice = choices.at(at);
    if (!choice || choice.why) return;
    setOpen(false);
    if (choice.key !== value) pick(choice.key);
  };

  useLayoutEffect(() => {
    const list = panel.current;
    const trigger = button.current;
    if (!open || !list || !trigger) return;
    list.showPopover?.();
    const place = () => {
      const [gap, edge] = [6, 8];
      const from = trigger.getBoundingClientRect();
      const [wide, tall] = [document.documentElement.clientWidth, window.innerHeight];
      list.style.minWidth = `${Math.min(Math.max(from.width, 208), wide - 2 * edge)}px`;
      list.style.maxHeight = '';
      // Its own size, not the one its opening animation gives it.
      const size = { width: list.offsetWidth, height: list.offsetHeight };
      const below = tall - from.bottom - gap - edge;
      const above = from.top - gap - edge;
      const up = size.height > below && above > below;
      const height = Math.min(size.height, Math.max(up ? above : below, 96));
      // Along the button's left edge; along its right one when that would leave the viewport.
      const left = from.left + size.width > wide - edge ? from.right - size.width : from.left;
      list.style.maxHeight = `${height}px`;
      list.style.top = `${up ? from.top - gap - height : from.bottom + gap}px`;
      list.style.left = `${Math.max(edge, Math.min(left, wide - edge - size.width))}px`;
      list.dataset.side = up ? 'up' : 'down';
    };
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!list.contains(target) && !trigger.contains(target)) setOpen(false);
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', outside);
    };
  }, [open]);

  useEffect(() => {
    if (open && byKeys)
      document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, byKeys, active, id]);

  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    const now = Date.now();
    const typing = now - typed.current.at < typingPause && typed.current.text !== '';
    const isLetter =
      key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      (key !== ' ' || typing);
    if (isLetter) {
      event.preventDefault();
      event.stopPropagation();
      const from = open ? active : start;
      const find = (text: string) => {
        // The same letter again goes to the next name that starts with it.
        const again = [...text].every((letter) => letter === text[0]);
        return choices
          .map((_, n) => (from + n + (again ? 1 : 0)) % choices.length)
          .find((n) => choices[n].name.toLowerCase().startsWith(again ? text[0] : text));
      };
      const letter = key.toLowerCase();
      const text = (typing ? typed.current.text : '') + letter;
      // Letters that match nothing together start again from the last one.
      const found = find(text) ?? find(letter);
      typed.current = { text: find(text) === undefined ? letter : text, at: now };
      if (open && found !== undefined) move(found);
      if (!open) show(found, true);
      return;
    }
    typed.current = { text: '', at: 0 };
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
        event.preventDefault();
        event.stopPropagation();
        show(key === 'Home' ? 0 : key === 'End' ? last : start, true);
      }
      return;
    }
    // While the list is open every key is its own: nothing behind it (the page's shortcuts) hears one.
    event.stopPropagation();
    if (key === 'Tab') return setOpen(false);
    event.preventDefault();
    if (key === 'Escape') setOpen(false);
    else if (key === 'ArrowDown') move(active + 1);
    else if (key === 'ArrowUp') move(active - 1);
    else if (key === 'Home' || key === 'PageUp') move(0);
    else if (key === 'End' || key === 'PageDown') move(last);
    else if (key === 'Enter' || key === ' ') choose(active);
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-label={label}
        aria-labelledby={labelledBy}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        // A button is pressed when Space comes up: the key already did its work going down.
        onKeyUp={(event) => event.key === ' ' && event.preventDefault()}
        onBlur={() => setOpen(false)}
        className="o-pick"
      >
        <span className="o-pick__value">{choices[chosen]?.name ?? placeholder}</span>
      </button>
      {open ? (
        <div
          ref={panel}
          id={id}
          popover="manual"
          role="listbox"
          aria-label={label}
          aria-labelledby={labelledBy}
          // Pressing on the list must not take the focus from the button.
          onMouseDown={(event) => event.preventDefault()}
          className={`o-pop o-base ${byKeys ? 'is-keys' : ''}`}
        >
          {choices.map((choice, n) => (
            // biome-ignore lint/a11y/useFocusableInteractive: the button keeps the focus and names the active option
            // biome-ignore lint/a11y/useKeyWithClickEvents: the keys are read on the button
            <div
              key={choice.key}
              id={`${id}-${n}`}
              role="option"
              aria-selected={n === chosen}
              aria-disabled={choice.why ? true : undefined}
              onPointerMove={() => {
                if (n !== active) setActive(n);
                if (byKeys) setByKeys(false);
              }}
              onClick={() => choose(n)}
              className={`o-opt ${n === active ? 'is-active' : ''}`}
            >
              {choice.dot ? <i className={`o-key o-key--${choice.dot}`} /> : null}
              <span className="o-opt__name">
                {choice.name}
                {choice.why ? <small>{choice.why}</small> : null}
              </span>
              {n === chosen ? <Icon name="check" className="o-opt__check" /> : null}
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}

/**
 * The Status pill is the control, in its Status's logo colour. With no entry it reads "Add".
 * `quiet` is for a view that holds one Status: the pill gives up its fill and keeps a dot of it.
 */
export function StatusSelect({
  item,
  wide = false,
  quiet = false,
  add = 'Add',
}: {
  item: Item;
  wide?: boolean;
  quiet?: boolean;
  add?: string;
}) {
  const { setStatus } = useEntry(item);
  const status = item.entry?.status;
  const early = !canComplete(item);
  return (
    <span
      className={`o-status o-status--${status ?? 'add'} ${wide ? 'o-status--wide' : ''} ${quiet && status ? 'o-status--quiet' : ''} ${item.entry?.paused ? 'is-paused' : ''}`}
    >
      {quiet && status ? <i className={`o-key o-key--${status}`} /> : null}
      <Picker<Status>
        label={status ? `Status of ${item.title}` : `Add ${item.title} to my lists`}
        value={status ?? null}
        placeholder={add}
        choices={statuses.map((s) => ({
          key: s,
          name: statusNames[s],
          dot: s,
          why: s === 'completed' && early ? 'Not all out yet' : undefined,
        }))}
        pick={setStatus}
      />
      <Icon name="down" />
    </span>
  );
}

/** "Sort by" and its choices, as the same dropdown in a pill. */
export function SortPicker<K extends string>({
  value,
  choices,
  pick,
  label = 'Sort by',
}: {
  value: K;
  choices: Record<K, string>;
  pick: (key: K) => void;
  label?: string;
}) {
  const id = useId();
  return (
    <div className="o-sort">
      <span id={id}>{label}</span>
      <span className="o-sort__pill">
        <Picker<K>
          labelledBy={id}
          value={value}
          choices={(Object.keys(choices) as K[]).map((key) => ({ key, name: choices[key] }))}
          pick={pick}
        />
        <Icon name="down" />
      </span>
    </div>
  );
}

/** Marks the next Episode, or a Movie as watched. Nothing to mark: nothing drawn. */
export function MarkButton({ item, as = 'pill' }: { item: Item; as?: 'pill' | 'round' | 'pop' }) {
  const { mark } = useEntry(item);
  const next = nextUp(item);
  const { entry } = item;
  if (!entry || !next || next.days > 0 || entry.status === 'completed') return null;
  const code = episodeAt(item, entry.watched)?.code;
  const label =
    item.kind === 'Movie' ? `Mark ${item.title} as watched` : `Mark ${item.title} ${code}`;
  if (as === 'round')
    return (
      <button
        type="button"
        onClick={mark}
        aria-label={label}
        title={label}
        className="o-round o-round--mark"
      >
        <Icon name="check" />
      </button>
    );
  return (
    <button
      type="button"
      onClick={mark}
      aria-label={label}
      className={as === 'pop' ? 'o-btn o-btn--pop' : 'o-btn o-btn--mark'}
    >
      <span className="o-btn__dot">
        <Icon name="check" />
      </span>
      {item.kind === 'Movie' ? 'Mark watched' : as === 'pop' ? `Mark ${code}` : 'Mark'}
    </button>
  );
}

/** Everything else an entry can do. `moves` adds the Status changes, for where the pill isn't shown. */
export function MoreMenu({
  item,
  moves = 'never',
}: {
  item: Item;
  moves?: 'never' | 'narrow' | 'always';
}) {
  const { open, menu, panelId, toggle, close } = useMenu();
  const { remove, setStatus, togglePaused } = useEntry(item);
  const { entry } = item;
  if (!entry) return null;
  const run = (act: () => void) => () => {
    close();
    act();
  };
  return (
    <div ref={menu} className="o-menu">
      <button
        type="button"
        aria-label={`More for ${item.title}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="o-round o-round--quiet"
      >
        <Icon name="more" />
      </button>
      {open ? (
        <div id={panelId} className="o-menu__panel">
          {moves === 'never'
            ? null
            : statuses
                .filter((s) => s !== entry.status)
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={s === 'completed' && !canComplete(item)}
                    onClick={run(() => setStatus(s))}
                    className={moves === 'narrow' ? 'o-menu__move' : ''}
                  >
                    <i className={`o-key o-key--${s}`} />
                    Move to {statusNames[s]}
                  </button>
                ))}
          {entry.status === 'watching' || entry.status === 'plan_to_watch' ? (
            <button type="button" onClick={run(togglePaused)}>
              <Icon name={entry.paused ? 'play' : 'pause'} />
              {entry.paused ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button type="button" onClick={run(remove)}>
            <Icon name="remove" className="o-icon--remove" />
            Remove from my lists
          </button>
        </div>
      ) : null}
    </div>
  );
}

const fillOf = (rating: number, n: number) =>
  rating >= n ? 'is-on' : rating >= n - 0.5 ? 'is-half' : '';

/** A Rating as five dots; a half is half a dot. */
export function RatingDots({ item }: { item: Item }) {
  const rating = item.entry?.rating ?? 0;
  if (!rating) return <span className="o-none">Not rated</span>;
  return (
    <span className="o-rating">
      <span role="img" aria-label={`Rated ${rating} out of 5`} className="o-rating__dots">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={fillOf(rating, n)} />
        ))}
      </span>
      <span aria-hidden="true">{rating}</span>
    </span>
  );
}

/** The same five dots as buttons. The same dot again gives the half below it. */
export function RatingEdit({ item }: { item: Item }) {
  const { rate } = useEntry(item);
  const rating = item.entry?.rating ?? 0;
  return (
    <fieldset className="o-rate">
      <legend>Your rating{rating ? <b> {rating}</b> : null}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} out of 5`}
          aria-pressed={rating === n}
          title="Press again for a half"
          onClick={() => rate(n)}
          className={fillOf(rating, n)}
        >
          <i />
        </button>
      ))}
    </fieldset>
  );
}

/** Does the line beside a Progress already name the Season ("S6 E5 · Sayonara")? Then the count can be bare. */
export const seasonBeside = (line?: string | null) =>
  line && /^S\d+ E\d+/.test(line) ? 'bare' : 'named';

/**
 * Progress as dots. A Season already watched is one large dot, the Season the person is in is one
 * small dot per Episode, the Seasons ahead are large empty ones. A Movie is a single dot.
 *
 * The number beside them counts what the small dots show: the Season in progress ("S6 · 4/6"), the
 * first Season of a Series not started, and the whole Series once every Episode is watched. `season`
 * is `bare` where the Episode line next to it already names the Season ("4/6").
 */
export function ProgressDots({
  item,
  count = true,
  season = 'named',
}: {
  item: Item;
  count?: boolean;
  season?: 'named' | 'bare';
}) {
  const all = total(item);
  const watched = item.entry?.watched ?? 0;
  if (!all) {
    const done = item.entry?.status === 'completed';
    return (
      <span className="o-dots">
        <span role="img" aria-label={done ? 'Watched' : 'Not watched yet'} className="o-dots__run">
          <i
            className={`o-dot o-dot--season ${done ? 'is-on' : ''}`}
            style={vars({ '--c': fade(1) })}
          />
        </span>
        {count ? (
          <span aria-hidden="true" className="o-dots__count">
            {done ? 'Watched' : 'Not watched'}
          </span>
        ) : null}
      </span>
    );
  }
  let start = 0;
  const seasons = item.seasons.map((episodes, n) => {
    const from = start;
    start += episodes.length;
    return {
      n: n + 1,
      from,
      length: episodes.length,
      seen: Math.min(Math.max(watched - from, 0), episodes.length),
    };
  });
  const current = seasons.find((s) => s.seen < s.length);
  const at = (index: number) => fade(all > 1 ? index / (all - 1) : 1);
  const whole = `${watched} of ${all}`;
  return (
    <span className="o-dots">
      <span
        role="img"
        aria-label={
          current
            ? `Season ${current.n}: ${current.seen} of ${current.length} episodes watched, ${whole} in all`
            : `${whole} episodes watched`
        }
        className="o-dots__run"
      >
        {seasons.map((s) =>
          s === current ? (
            <span key={s.from} className="o-dots__season">
              {Array.from({ length: s.length }, (_, e) => (
                <i
                  // biome-ignore lint/suspicious/noArrayIndexKey: an Episode is its number
                  key={e}
                  className={`o-dot ${e < s.seen ? 'is-on' : ''}`}
                  style={vars({ '--c': at(s.from + e) })}
                />
              ))}
            </span>
          ) : (
            <i
              key={s.from}
              className={`o-dot o-dot--season ${s.seen === s.length ? 'is-on' : ''}`}
              style={vars({ '--c': at(s.from + (s.length - 1) / 2) })}
            />
          ),
        )}
      </span>
      {count ? (
        <span aria-hidden="true" className="o-dots__count">
          {current
            ? `${season === 'named' ? `S${current.n} · ` : ''}${current.seen}/${current.length}`
            : `${watched}/${all}`}
        </span>
      ) : null}
    </span>
  );
}

/** Two or three choices as one pill. */
export function Switch<K extends string>({
  label,
  options,
  value,
  pick,
}: {
  label: string;
  options: Record<K, { name: string; icon?: string }>;
  value: K;
  pick: (key: K) => void;
}) {
  return (
    <fieldset className="o-switch">
      <legend>{label}</legend>
      {(Object.keys(options) as K[]).map((key) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => pick(key)}>
          {options[key].icon ? <Icon name={options[key].icon} /> : null}
          {options[key].name}
        </button>
      ))}
    </fieldset>
  );
}

/** A heading with the dot of its arm, and a count as a dot. */
export function Heading({
  children,
  count,
  tone = 'fade',
  id,
}: {
  children: ReactNode;
  count?: number;
  tone?: 'fade' | 'mid' | 'raspberry';
  id?: string;
}) {
  return (
    <h2 id={id} tabIndex={id ? -1 : undefined} className={`o-h2 o-h2--${tone}`}>
      {children}
      {count != null ? <Count>{count}</Count> : null}
    </h2>
  );
}

/** A result or a trending title: the poster, the facts, and the Status or "Add". */
export function TitleRow({ item }: { item: Item }) {
  return (
    <li className="o-row o-row--title">
      <MediaLink item={item} className="o-row__main">
        <Poster item={item} small />
        <span className="o-row__text">
          <span className="o-row__title">{item.title}</span>
          <span className="o-row__sub">
            {item.kind} · {item.year}
            {item.genres.length ? ` · ${item.genres.slice(0, 2).join(', ')}` : ''}
          </span>
        </span>
      </MediaLink>
      <StatusSelect item={item} />
      <MoreMenu item={item} />
    </li>
  );
}
