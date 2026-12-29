// PROTOTYPE, throwaway: the "orbit2" direction's own controls. Every one is a dot, a pill or a circle.
// A poster is a circle only on the spiral; everywhere a title is read off it, it keeps its 2:3 shape.
import type { CSSProperties, ReactNode } from 'react';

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
      <select
        aria-label={status ? `Status of ${item.title}` : `Add ${item.title} to my lists`}
        value={status ?? ''}
        onChange={(e) => setStatus(e.target.value as Status)}
      >
        {status ? null : (
          <option value="" disabled>
            {add}
          </option>
        )}
        {statuses.map((s) => (
          <option key={s} value={s} disabled={s === 'completed' && early}>
            {statusNames[s]}
            {s === 'completed' && early ? ' (not all out yet)' : ''}
          </option>
        ))}
      </select>
      <Icon name="down" />
    </span>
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
      <button type="button" onClick={mark} aria-label={label} className="o-round o-round--mark">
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

/**
 * Progress as dots. A Season already watched is one large dot, the Season the person is in is one
 * small dot per Episode, the Seasons ahead are large empty ones. A Movie is a single dot.
 */
export function ProgressDots({ item, count = true }: { item: Item; count?: boolean }) {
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
  const seasons = item.seasons.map((season) => {
    const from = start;
    start += season.length;
    return {
      from,
      length: season.length,
      seen: Math.min(Math.max(watched - from, 0), season.length),
    };
  });
  const current = seasons.find((s) => s.seen < s.length);
  const at = (index: number) => fade(all > 1 ? index / (all - 1) : 1);
  return (
    <span className="o-dots">
      <span role="img" aria-label={`${watched} of ${all} episodes watched`} className="o-dots__run">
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
          {watched}/{all}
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
