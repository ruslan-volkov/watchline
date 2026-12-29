// PROTOTYPE, throwaway: the pieces every Week page uses. The look is in style.css.
import { type CSSProperties, type MouseEvent, type ReactNode, useState } from 'react';

import {
  brand,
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

/* ---------- The fade, walked ---------- */

/** Bright, for dots and discs on cream. They carry a darker edge, since amber alone is 1.9:1 there. */
const bright = ['#FEA121', '#FD853C', '#FC6957', '#FA4D72', '#F9318D'];
/** Darker at the amber end, for marks that stand alone on cream or white: at least 3.1:1 there. */
const strong = ['#D47000', '#E4680B', '#EE6420', '#F44A56', '#F9318D'];

function between(stops: readonly string[], t: number) {
  const at = Math.min(Math.max(t, 0), 1) * (stops.length - 1);
  const from = Math.min(Math.floor(at), stops.length - 2);
  const channel = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mixed = [0, 1, 2].map((i) =>
    Math.round(
      channel(stops[from], i) * (1 - (at - from)) + channel(stops[from + 1], i) * (at - from),
    ),
  );
  return `rgb(${mixed.join(' ')})`;
}
/** A place on the fade, 0 (amber) to 1 (pink). Goes with the class `wk-hue`, which picks the theme's. */
export const hue = (t: number) =>
  ({
    '--h-light': between(bright, t),
    '--h-strong': between(strong, t),
    '--h-dark': between(brand.fadeOnDark, t),
  }) as CSSProperties;

/* ---------- A day as a dot ---------- */

/** Where a dot's pips sit, as on a die. A lone title is the dot itself: no pip, or it reads as a radio button. */
const pips: [number, number][][] = [
  [],
  [],
  [
    [-1, 1],
    [1, -1],
  ],
  [
    [-1, 1],
    [0, 0],
    [1, -1],
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ],
];
/** Each further title makes the dot 1.2 times bigger, the logo's own step, up to five titles. */
const sizeOf = (count: number) =>
  count > 5 ? 68 : count ? Math.round(30 * 1.2 ** (count - 1)) : 15;

/** A day: hollow when nothing comes out, else a full dot, with one pip per title from two on (ten and up: the number). */
export function DayDot({ count }: { count: number }) {
  const size = sizeOf(count);
  const spread = size * (count === 2 ? 0.19 : count < 6 ? 0.235 : 0.26);
  const pip = count < 4 ? 3.8 : 4.8;
  return (
    <svg
      aria-hidden="true"
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      className={`wk-daydot ${count ? '' : 'wk-daydot-empty'}`}
      style={{ '--size': `${size}px` } as CSSProperties}
    >
      <circle r={size / 2 - 1} className="wk-daydot-body" />
      {count > 9 ? (
        <text textAnchor="middle" dominantBaseline="central" className="wk-daydot-number">
          {count}
        </text>
      ) : (
        pips[count].map(([x, y]) => (
          <circle key={`${x} ${y}`} cx={x * spread} cy={y * spread} r={pip} className="wk-pip" />
        ))
      )}
    </svg>
  );
}

/* ---------- Icons ---------- */

const paths: Record<string, ReactNode> = {
  home: (
    <path d="M4 10.8 12 4l8 6.800V19a1.500 1.500 0 0 1-1.500 1.500H15V15H9v5.500H5.500A1.500 1.500 0 0 1 4 19z" />
  ),
  lists: (
    <>
      <rect x="3.500" y="4.500" width="10" height="15" rx="2.500" />
      <path d="M17 6.500v11M20.500 8.500v7" />
    </>
  ),
  friends: (
    <>
      <circle cx="9" cy="8" r="3.500" />
      <path d="M2.500 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500" />
    </>
  ),
  recommendations: <path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />,
  search: (
    <>
      <circle cx="10.500" cy="10.500" r="6.500" />
      <path d="M15.500 15.500 21 21" />
    </>
  ),
  feedback: (
    <path d="M5 4.500h14a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2h-6.500L8 20.500V17H5a2 2 0 0 1-2-2V6.500a2 2 0 0 1 2-2z" />
  ),
  check: <path d="M5 12.500 10 17.500 19.500 7" />,
  down: <path d="M6 9.500 12 15.500 18 9.500" />,
  left: <path d="M14.500 6 8.500 12l6 6" />,
  right: <path d="M9.500 6 15.500 12l-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  pause: <path d="M9 6v12M15 6v12" />,
  play: <path d="M8 5.500v13l10.500-6.500z" />,
  remove: <path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12h8.400L17 7" />,
  note: <path d="M4.500 19.500 5.500 15 16 4.500l3.500 3.500L9 18.500zM13.500 7l3.500 3.500" />,
  posters: (
    <>
      <rect x="4" y="4.500" width="6.500" height="15" rx="2" />
      <rect x="13.500" y="4.500" width="6.500" height="15" rx="2" />
    </>
  ),
  table: <path d="M4 6.500h16M4 12h16M4 17.500h16" />,
  days: (
    <>
      <circle cx="4.500" cy="12" r="1.500" />
      <circle cx="11.500" cy="12" r="3.200" />
      <circle cx="19.500" cy="12" r="1.500" />
    </>
  ),
  months: (
    <>
      <rect x="3.500" y="5" width="17" height="15" rx="3" />
      <path d="M3.500 10h17M8 3v4M16 3v4" />
    </>
  ),
};

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`wk-icon ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.200"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

/* ---------- Titles ---------- */

/** A 2:3 poster. With no picture: the title, set large on the fade. */
export function Poster({ item }: { item: Item }) {
  return item.poster ? (
    <img src={item.poster} alt="" className="wk-poster" />
  ) : (
    <span aria-hidden="true" className="wk-poster wk-poster-none">
      <span>{item.title}</span>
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
      className={`wk-link ${className}`}
    >
      {children ?? item.title}
    </button>
  );
}

/** What Mark would mark now, or null: nothing is out, or the entry is finished. */
export function markable(item: Item) {
  const { entry } = item;
  const next = nextUp(item);
  if (!entry || !next || next.days > 0) return null;
  if (entry.status === 'completed' || entry.status === 'dropped') return null;
  const code = episodeAt(item, entry.watched)?.code;
  return item.kind === 'Movie'
    ? { text: 'Mark watched', name: `Mark ${item.title} as watched` }
    : { text: `Mark ${code}`, name: `Mark ${item.title} ${code}` };
}

/** `full`: says what it marks. `quiet`: "Mark", in a row. `round`: only the tick. */
export function MarkButton({
  item,
  look = 'quiet',
  className = '',
}: {
  item: Item;
  look?: 'full' | 'quiet' | 'round';
  className?: string;
}) {
  const { mark } = useEntry(item);
  const what = markable(item);
  if (!what) return null;
  return (
    <button
      type="button"
      onClick={mark}
      aria-label={what.name}
      title={look === 'round' ? what.text : undefined}
      className={`wk-mark wk-mark-${look} ${className}`}
    >
      <span className="wk-mark-dot">
        <Icon name="check" />
      </span>
      {look === 'round' ? null : <span>{look === 'full' ? what.text : 'Mark'}</span>}
    </button>
  );
}

/** The four Statuses, plus Pause and Remove for an entry. With no entry it reads "Add". */
export function StatusMenu({
  item,
  wide = false,
  extras = true,
}: {
  item: Item;
  wide?: boolean;
  extras?: boolean;
}) {
  const { open, menu, panelId, toggle, close } = useMenu();
  const { setStatus, togglePaused, remove } = useEntry(item);
  const [place, setPlace] = useState('');
  const { entry } = item;
  const run = (act: () => void) => () => {
    close();
    act();
  };
  const onToggle = (event: MouseEvent<HTMLButtonElement>) => {
    // The panel opens under the pill, unless it would leave the window: then to the right, or above.
    const pill = event.currentTarget.getBoundingClientRect();
    const floor = window.innerHeight - (window.innerWidth < 900 ? 84 : 0);
    const right = pill.left + 244 > window.innerWidth ? 'wk-pop-right' : '';
    const up = pill.bottom + 330 > floor && pill.top > 420 ? 'wk-pop-up' : '';
    setPlace(`${right} ${up}`);
    toggle();
  };
  const canPause = entry?.status === 'watching' || entry?.status === 'plan_to_watch';
  return (
    <div ref={menu} className={`wk-menu ${wide ? 'wk-menu-wide' : ''}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={
          entry
            ? `${item.title}: ${statusNames[entry.status]}${entry.paused ? ', paused' : ''}, change`
            : `Add ${item.title}`
        }
        onClick={onToggle}
        className={`wk-status ${entry ? '' : 'wk-status-add'}`}
      >
        {entry ? (
          entry.paused ? (
            <Icon name="pause" />
          ) : (
            <span className={`wk-statusdot wk-statusdot-${entry.status}`} />
          )
        ) : (
          <Icon name="plus" />
        )}
        <span className="wk-status-name">{entry ? statusNames[entry.status] : 'Add'}</span>
        <Icon name="down" />
      </button>
      {open ? (
        <div id={panelId} className={`wk-pop ${place}`}>
          <p className="wk-pop-title">{entry ? 'Move to' : 'Add as'}</p>
          {statuses.map((s: Status) => {
            const early = s === 'completed' && !canComplete(item);
            return (
              <button
                key={s}
                type="button"
                disabled={early}
                aria-current={entry?.status === s ? 'true' : undefined}
                onClick={run(() => setStatus(s))}
                className="wk-pop-item"
              >
                <span className={`wk-statusdot wk-statusdot-${s}`} />
                <span className="wk-pop-name">
                  {statusNames[s]}
                  {early ? <small>Not all out yet</small> : null}
                </span>
                {entry?.status === s ? <Icon name="check" /> : null}
              </button>
            );
          })}
          {entry && extras ? (
            <>
              <hr />
              {canPause ? (
                <button type="button" onClick={run(togglePaused)} className="wk-pop-item">
                  <Icon name={entry.paused ? 'play' : 'pause'} />
                  <span className="wk-pop-name">{entry.paused ? 'Resume' : 'Pause'}</span>
                </button>
              ) : null}
              <button type="button" onClick={run(remove)} className="wk-pop-item wk-danger">
                <Icon name="remove" />
                <span className="wk-pop-name">Remove from my lists</span>
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Progress over the whole Series: a piece per Season, as long as the Season, walking the fade. */
export function Progress({ item, words = false }: { item: Item; words?: boolean }) {
  const all = total(item);
  if (!all || !item.entry) return null;
  const { watched } = item.entry;
  let before = 0;
  return (
    <span className="wk-progress">
      <span aria-hidden="true" className="wk-segments">
        {item.seasons.map((season, s) => {
          const seen = Math.min(Math.max(watched - before, 0), season.length);
          before += season.length;
          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
              key={s}
              className="wk-hue"
              style={{ flexGrow: season.length, ...hue(s / Math.max(item.seasons.length - 1, 1)) }}
            >
              <i style={{ width: `${(seen / season.length) * 100}%` }} />
            </span>
          );
        })}
      </span>
      <span className="wk-progress-count">
        {words ? `${watched} of ${all} watched` : `${watched}/${all}`}
      </span>
    </span>
  );
}

const star =
  'M12 3.200l2.700 5.600 6.100.8-4.500 4.200 1.150 6-5.450-3-5.450 3 1.150-6-4.500-4.200 6.100-.8z';
function Star({ fill }: { fill: 'full' | 'half' | 'none' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="wk-star">
      <path d={star} className="wk-star-empty" />
      {fill === 'none' ? null : (
        <path d={star} className={`wk-star-full ${fill === 'half' ? 'wk-star-half' : ''}`} />
      )}
    </svg>
  );
}

/** The Rating as written: one star and the number. */
export function Rated({ item }: { item: Item }) {
  const rating = item.entry?.rating;
  if (!rating) return <span className="wk-none">Not rated</span>;
  return (
    <span className="wk-rated">
      <Star fill="full" />
      {rating}
    </span>
  );
}

/** The Rating as five buttons; the same star again gives the half below it. */
export function Stars({ item }: { item: Item }) {
  const { rate } = useEntry(item);
  const rating = item.entry?.rating ?? 0;
  return (
    <fieldset className="wk-stars">
      <legend className="wk-sr">Your rating{rating ? `: ${rating}` : ''}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          aria-pressed={rating === n}
          title="Click again for a half star"
          onClick={() => rate(n)}
          className="wk-hue"
          style={hue((n - 1) / 4)}
        >
          <Star fill={rating >= n ? 'full' : rating >= n - 0.5 ? 'half' : 'none'} />
        </button>
      ))}
    </fieldset>
  );
}

export function Switch<K extends string>({
  label,
  options,
  value,
  pick,
}: {
  label: string;
  options: Record<K, [string, string]>;
  value: K;
  pick: (key: K) => void;
}) {
  return (
    <fieldset className="wk-switch">
      <legend className="wk-sr">{label}</legend>
      {(Object.keys(options) as K[]).map((key) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => pick(key)}>
          <Icon name={options[key][1]} />
          {options[key][0]}
        </button>
      ))}
    </fieldset>
  );
}

/** One title as a large poster with its name, a line and the Status pill under it. */
export function PosterCard({ item, note }: { item: Item; note?: ReactNode }) {
  const tracked = item.entry && item.kind === 'Series' && item.entry.watched > 0;
  return (
    <li className="wk-card">
      <div className="wk-card-art">
        <MediaLink item={item} label={item.title} className="wk-card-poster">
          <Poster item={item} />
        </MediaLink>
        <MarkButton item={item} look="round" />
      </div>
      <MediaLink item={item} className="wk-card-title" />
      <div className="wk-card-note">{note}</div>
      {tracked ? <Progress item={item} /> : null}
      <StatusMenu item={item} wide />
    </li>
  );
}
