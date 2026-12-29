// PROTOTYPE, throwaway: Console's controls. Every page uses these and nothing else.
import { useId, useLayoutEffect, useRef, useState } from 'react';

import {
  airsIn,
  canComplete,
  dateIn,
  type Entry,
  episodeAt,
  type Item,
  type ListKey,
  nextUp,
  type Status,
  statuses,
  statusNames,
  store,
  total,
  useEntry,
  useNav,
  whenText,
} from '../kit';
import { usePlace, useSkin, waitsOn } from './model';

const paths = {
  search: <path d="M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10ZM10.600 10.600 14 14" />,
  home: <path d="M2.500 7 8 2.500 13.500 7v6.500h-4v-4h-3v4h-4V7Z" />,
  lists: <path d="M2.500 4h.010M2.500 8h.010M2.500 12h.010M5.500 4h8M5.500 8h8M5.500 12h8" />,
  friends: (
    <path d="M6 7.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM1.500 13.500c0-2.500 2-4 4.500-4s4.500 1.500 4.500 4M10.500 2.700a2.500 2.500 0 0 1 0 4.600M12 9.900c1.500.500 2.500 1.800 2.500 3.600" />
  ),
  recommendations: <path d="M14 2 7 9M14 2 9.500 14 7 9 2 6.500 14 2Z" />,
  feedback: <path d="M2.500 3h11v8H7l-3 2.500V11H2.500V3Z" />,
  side: <path d="M2.500 3h11v10h-11V3ZM6.500 3v10" />,
  check: <path d="m3 8.500 3.200 3.200L13 4.800" />,
  more: <path d="M3.500 8h.010M8 8h.010M12.500 8h.010" strokeWidth="2.200" />,
  down: <path d="m4.500 6.500 3.500 3.500 3.500-3.500" />,
  right: <path d="m6.500 4.500 3.500 3.500-3.500 3.500" />,
  prev: <path d="m4 10 4-4 4 4" />,
  next: <path d="m4 6 4 4 4-4" />,
  left: <path d="M9.500 4.500 6 8l3.500 3.500" />,
  close: <path d="m4 4 8 8M12 4l-8 8" />,
  expand: <path d="M9.500 2.500h4v4M13.500 2.500 9 7M6.500 13.500h-4v-4M2.500 13.500 7 9" />,
  shrink: <path d="M13.500 6.500h-4v-4M9.500 6.500 14 2M2.500 9.500h4v4M6.500 9.500 2 14" />,
  plus: <path d="M8 3v10M3 8h10" />,
  pause: <path d="M5.500 3.500v9M10.500 3.500v9" />,
  play: <path d="M5 3.500 12 8l-7 4.500v-9Z" />,
  trash: <path d="M3 4.500h10M6.500 4.500v-2h3v2M4.500 4.500l.500 9h6l.500-9" />,
  note: <path d="M3 2.500h10v11H3v-11ZM5.500 6h5M5.500 9h3" />,
  asc: <path d="M8 13V3.500M4.500 7 8 3.500 11.500 7" />,
  desc: <path d="M8 3v9.500M4.500 9 8 12.500 11.500 9" />,
  key: <path d="M2 4.500h12v7H2v-7ZM5 9.200h6M4.500 7h.010M7 7h.010M9.300 7h.010M11.500 7h.010" />,
};
export type IconName = keyof typeof paths;
export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`icon ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.400"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

/** A Status as a shape, so it reads without colour. Also names the six views. */
export function Glyph({ of }: { of: ListKey }) {
  return useSkin() === 'orbit' ? <DotGlyph of={of} /> : <LineGlyph of={of} />;
}

/** Orbit's: a dot in the Status's colour, with a small sign in it so that it still reads without. */
function DotGlyph({ of }: { of: ListKey }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="icon"
      fill="none"
      strokeWidth="1.600"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {of === 'all' ? (
        <>
          <circle cx="8" cy="4.600" r="2.700" className="disc plan" />
          <circle cx="4.400" cy="10.800" r="2.700" className="disc now" />
          <circle cx="11.600" cy="10.800" r="2.700" className="disc completed" />
        </>
      ) : (
        <circle cx="8" cy="8" r="5.400" className={`disc one ${of}`} />
      )}
      {of === 'now' ? <path d="M8 5a3 3 0 0 1 0 6V5Z" fill="#2b1433" /> : null}
      {of === 'completed' ? (
        <path d="m5.500 8.200 1.800 1.800 3.300-3.600" className="sign" />
      ) : null}
      {of === 'dropped' ? <path d="m6 6 4 4M10 6l-4 4" stroke="#fbfaf8" /> : null}
      {of === 'paused' ? <path d="M6.500 6v4M9.500 6v4" className="sign on-ground" /> : null}
    </svg>
  );
}

function LineGlyph({ of }: { of: ListKey }) {
  const ring = <circle cx="8" cy="8" r="5.500" />;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`icon glyph-${of}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.400"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {of === 'plan' ? (
        <circle cx="8" cy="8" r="5.500" strokeDasharray="0.010 3.446" strokeWidth="1.900" />
      ) : of === 'now' ? (
        <>
          {ring}
          <path d="M8 5a3 3 0 0 1 0 6V5Z" fill="currentColor" strokeWidth="0" />
        </>
      ) : of === 'completed' ? (
        <>
          <circle cx="8" cy="8" r="6.200" fill="currentColor" strokeWidth="0" />
          <path d="m5.400 8.200 1.800 1.800 3.500-3.700" className="knock" />
        </>
      ) : of === 'dropped' ? (
        <>
          {ring}
          <path d="m6 6 4 4M10 6l-4 4" />
        </>
      ) : of === 'paused' ? (
        <>
          {ring}
          <path d="M6.600 6v4M9.400 6v4" />
        </>
      ) : (
        <path d="M3 4h10M3 8h10M3 12h10" />
      )}
    </svg>
  );
}
const glyphs: Record<Status, ListKey> = {
  plan_to_watch: 'plan',
  watching: 'now',
  completed: 'completed',
  dropped: 'dropped',
};
export const glyphOf = (e: Entry): ListKey =>
  e.paused && e.status !== 'dropped' && e.status !== 'completed' ? 'paused' : glyphs[e.status];

export function Poster({ item, className = '' }: { item: Item; className?: string }) {
  return item.poster ? (
    <img src={item.poster} alt="" loading="lazy" className={`poster ${className}`} />
  ) : (
    <span aria-hidden="true" className={`poster none ${className}`}>
      <span>{item.title}</span>
      <b>{item.title.replace(/^the /i, '')[0]}</b>
    </span>
  );
}

/** The title is the row's button; its press area and its focus ring cover the whole row. */
export function TitleButton({ item, children }: { item: Item; children?: React.ReactNode }) {
  const { open, openId } = usePlace();
  return (
    <button
      type="button"
      data-open={item.id}
      aria-current={openId === item.id ? 'true' : undefined}
      onClick={() => open(item.id)}
      className="title"
    >
      {children ?? item.title}
    </button>
  );
}

/** A small panel in the top layer, so no scrolling pane cuts it. */
export function Popover({
  label,
  trigger,
  className,
  children,
}: {
  label: string;
  trigger: React.ReactNode;
  className: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    const [from, box] = [button.current, panel.current];
    if (!from || !box || !shown) return;
    const at = from.getBoundingClientRect();
    const below = at.bottom + 4 + box.offsetHeight < innerHeight;
    const left = at.left + box.offsetWidth < innerWidth - 8 ? at.left : at.right - box.offsetWidth;
    box.style.left = `${Math.max(8, left)}px`;
    box.style.top = `${Math.max(8, below ? at.bottom + 4 : at.top - 4 - box.offsetHeight)}px`;
    box.dataset.placed = '';
    const hide = () => box.hidePopover();
    addEventListener('resize', hide);
    addEventListener('wheel', hide, { passive: true });
    return () => {
      delete box.dataset.placed;
      removeEventListener('resize', hide);
      removeEventListener('wheel', hide);
    };
  }, [shown]);
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={shown}
        popoverTarget={id}
        className={className}
      >
        {trigger}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        className="popover"
        onToggle={(e) => setShown(e.newState === 'open')}
      >
        {shown ? children(() => panel.current?.hidePopover()) : null}
      </div>
    </>
  );
}

/** A Status change on something already on a list says where it went, with Undo. */
function useStatus(item: Item) {
  const { toast } = useNav();
  const { setStatus } = useEntry(item);
  const before = item.entry;
  return (status: Status) => {
    setStatus(status);
    if (before)
      toast(`${item.title} moved to ${statusNames[status]}`, () => store.change(item.id, before));
  };
}

function StatusOptions({ item, skip }: { item: Item; skip?: Status }) {
  return statuses
    .filter((s) => s !== skip)
    .map((s) => {
      const early = s === 'completed' && !canComplete(item);
      return (
        <option key={s} value={s} disabled={early}>
          {statusNames[s]}
          {early ? ' (not all out yet)' : ''}
        </option>
      );
    });
}

/** The Status, changed where it is read. With no entry it reads "Add". */
export function StatusSelect({ item, boxed = false }: { item: Item; boxed?: boolean }) {
  const change = useStatus(item);
  const { entry } = item;
  return (
    <span className={`status ${boxed || !entry ? 'boxed' : ''}`}>
      {entry ? <Glyph of={glyphOf(entry)} /> : <Icon name="plus" />}
      <select
        aria-label={
          entry ? `Status of ${item.title}${entry.paused ? ', paused' : ''}` : `Add ${item.title}`
        }
        value={entry?.status ?? ''}
        onChange={(e) => change(e.target.value as Status)}
      >
        {entry ? null : (
          <option value="" disabled>
            Add
          </option>
        )}
        <StatusOptions item={item} />
      </select>
      <Icon name="down" className="caret" />
    </span>
  );
}

/** The one yellow button: adding a Media that has no entry. */
export function AddButtons({ item }: { item: Item }) {
  const { setStatus } = useEntry(item);
  return (
    <div className="actions">
      <button type="button" className="primary" onClick={() => setStatus('plan_to_watch')}>
        <Icon name="plus" />
        Add to Plan to watch
      </button>
      <span className="status boxed">
        <select
          aria-label={`Add ${item.title} with another status`}
          value=""
          onChange={(e) => setStatus(e.target.value as Status)}
        >
          <option value="" disabled>
            Add as…
          </option>
          <StatusOptions item={item} skip="plan_to_watch" />
        </select>
        <Icon name="down" className="caret" />
      </span>
    </div>
  );
}

/** What can be marked now: an aired Episode, a Movie that is out. */
export const canMark = (item: Item) => {
  const next = waitsOn(item);
  return !!next && next.days <= 0;
};
export function MarkButton({ item, primary = false }: { item: Item; primary?: boolean }) {
  const { mark } = useEntry(item);
  if (!canMark(item)) return null;
  const code = item.kind === 'Movie' ? null : episodeAt(item, item.entry?.watched ?? 0)?.code;
  return (
    <button
      type="button"
      data-mark={primary ? undefined : ''}
      data-primary-mark={primary ? '' : undefined}
      onClick={mark}
      aria-label={code ? `Mark ${item.title} ${code}` : `Mark ${item.title} as watched`}
      className={primary ? 'primary' : 'plain'}
    >
      <Icon name="check" />
      {primary ? (code ? `Mark ${code}` : 'Mark as watched') : 'Mark'}
    </button>
  );
}

export const canPause = (item: Item) =>
  item.entry?.status === 'watching' || item.entry?.status === 'plan_to_watch';

export function MoreMenu({ item }: { item: Item }) {
  const { togglePaused, remove } = useEntry(item);
  const { open } = usePlace();
  if (!item.entry) return null;
  return (
    <Popover label={`More for ${item.title}`} trigger={<Icon name="more" />} className="square">
      {(close) => (
        <>
          <button
            type="button"
            onClick={() => {
              close();
              open(item.id);
            }}
          >
            <Icon name="side" />
            Open
          </button>
          {canPause(item) ? (
            <button
              type="button"
              onClick={() => {
                close();
                togglePaused();
              }}
            >
              <Icon name={item.entry?.paused ? 'play' : 'pause'} />
              {item.entry?.paused ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              close();
              remove();
            }}
          >
            <Icon name="trash" />
            Remove from my lists
          </button>
        </>
      )}
    </Popover>
  );
}

/** Orbit's Progress: eight dots, as on an arm of the logo's spiral. All eight only when all is watched. */
function EightDots({ watched, all }: { watched: number; all: number }) {
  const on =
    watched === all ? 8 : Math.min(7, Math.max(watched ? 1 : 0, Math.round((watched / all) * 8)));
  return (
    <span aria-hidden="true" className="dots eight">
      {Array.from({ length: 8 }, (_, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the dots never move
        <Dot key={n} on={n < on} at={n / 7} />
      ))}
    </span>
  );
}
/** Where there is room, D's own: a large dot per Season, a small one per Episode of the one in progress. */
function SeasonDots({ item, watched }: { item: Item; watched: number }) {
  const all = total(item);
  let start = 0;
  return (
    <span aria-hidden="true" className="dots">
      {item.seasons.map((season) => {
        const from = start;
        start += season.length;
        const inProgress = watched >= from && watched < start;
        return inProgress ? (
          season.map((name, e) => (
            <Dot key={`${from + e} ${name}`} on={from + e < watched} at={(from + e) / all} />
          ))
        ) : (
          <Dot key={from} season on={watched >= start} at={from / all} />
        );
      })}
    </span>
  );
}
const Dot = ({ on, at, season = false }: { on: boolean; at: number; season?: boolean }) => (
  <i
    className={`${on ? 'on' : ''} ${season ? 'season' : ''}`}
    style={{ '--at': `${Math.round(at * 100)}%` } as React.CSSProperties}
  />
);

/** `seasons`: there is room to tell the Seasons apart, for a look that does. */
export function Progress({ item, seasons = false }: { item: Item; seasons?: boolean }) {
  const orbit = useSkin() === 'orbit';
  const all = total(item);
  if (!all || !item.entry) return null;
  const { watched } = item.entry;
  return (
    <span className="progress">
      {orbit ? (
        seasons ? (
          <SeasonDots item={item} watched={watched} />
        ) : (
          <EightDots watched={watched} all={all} />
        )
      ) : (
        <span aria-hidden="true" className="track">
          <span style={{ width: `${(watched / all) * 100}%` }} />
        </span>
      )}
      <span>
        {watched}/{all}
      </span>
    </span>
  );
}

/** One of the Rating's five: a star, or a dot in Orbit. */
export function Star({ fill }: { fill: 0 | 0.5 | 1 }) {
  const orbit = useSkin() === 'orbit';
  const star =
    'm8 1.800 1.900 3.950 4.350.570-3.180 3.010.790 4.310L8 11.550l-3.860 2.090.790-4.310L1.750 6.320l4.350-.570L8 1.800Z';
  const shape = orbit ? 'M8 1.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13Z' : star;
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="icon star" data-fill={fill}>
      <path d={shape} className="edge" />
      {fill ? (
        <path
          d={shape}
          className="full"
          style={fill === 0.5 ? { clipPath: 'inset(0 50% 0 0)' } : {}}
        />
      ) : null}
    </svg>
  );
}

export function Switch<K extends string>({
  label,
  options,
  value,
  pick,
}: {
  label: string;
  options: Record<K, string>;
  value: K;
  pick: (key: K) => void;
}) {
  return (
    <fieldset className="switch">
      <legend className="hidden-text">{label}</legend>
      {(Object.keys(options) as K[]).map((key) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => pick(key)}>
          {options[key]}
        </button>
      ))}
    </fieldset>
  );
}

/** "Fri, Jan 2", or "Nov 24, 2027" when it is far. */
export const dayText = (days: number) =>
  dateIn(days).toLocaleDateString(
    'en-US',
    Math.abs(days) > 300
      ? { month: 'short', day: 'numeric', year: 'numeric' }
      : { weekday: 'short', month: 'short', day: 'numeric' },
  );

/** "S2 E6 · Attila" and when; a Movie shows its release. */
export function nextText(item: Item) {
  const next = nextUp(item);
  if (!next) return null;
  return { ...next, when: next.days > 0 || next.days >= -14 ? whenText(next.days) : 'Out' };
}
export const aired = (item: Item, index: number) => airsIn(item, index) <= 0;
