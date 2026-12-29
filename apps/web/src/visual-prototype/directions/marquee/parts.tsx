// PROTOTYPE, throwaway: B "Marquee". The controls every page of this direction uses.
import type { ReactNode } from 'react';

import {
  canComplete,
  episodeAt,
  type Item,
  Mark,
  nextUp,
  type Status,
  statuses,
  statusNames,
  total,
  useEntry,
  useMenu,
  useNav,
} from '../../kit';

const icons = {
  home: 'M4 11.200 12 4.500l8 6.700V19a1 1 0 0 1-1 1h-4.500v-5.500h-5V20H5a1 1 0 0 1-1-1z',
  lists: 'M4.500 4.500h6v9h-6zM13.500 4.500h6v9h-6zM4.500 17h15M4.500 20h9',
  friends:
    'M9 11.500a3.250 3.250 0 1 0 0-6.500 3.250 3.250 0 0 0 0 6.500zM3 19.500a6 6 0 0 1 12 0M15.800 5.300a3.250 3.250 0 0 1 0 6M17.500 14.300a6 6 0 0 1 3.500 5.200',
  recommendations:
    'M4 8.500a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.700a1.800 1.800 0 0 0 0 3.600v1.700a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.700a1.800 1.800 0 0 0 0-3.600zM14.500 6.500v2M14.500 11v2M14.500 15.500v2',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 20 20',
  feedback:
    'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4.500 3.500V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  check: 'M5 12.500l4.500 4.500L19 7',
  chevron: 'M6 9.500l6 6 6-6',
  left: 'M14.500 5.500 8 12l6.500 6.500',
  right: 'M9.500 5.500 16 12l-6.500 6.500',
  pause: 'M8.500 5.500v13M15.500 5.500v13',
  play: 'M8 5.500v13l10.500-6.500z',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v6M13.500 10.500v6',
  note: 'M5 19l.8-3.700L15.900 5.200a1.400 1.400 0 0 1 2 0l.9.900a1.400 1.400 0 0 1 0 2L8.700 18.200zM13.800 7.300l2.900 2.900',
  plus: 'M12 5v14M5 12h14',
} as const;
export type IconName = keyof typeof icons;

export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`mq-icon ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.900"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

const starPath =
  'M12 2.800l2.750 5.900 6.450.800-4.750 4.450 1.250 6.400L12 17.150l-5.700 3.200 1.250-6.400L2.800 9.500l6.450-.800z';
function Star({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`mq-star ${className}`}>
      <path d={starPath} />
    </svg>
  );
}

/** A poster, 2:3, as wide as its place. `glow` hangs a blurred copy behind it, like a lit lightbox. */
export function Poster({ item, glow = false }: { item: Item; glow?: boolean }) {
  return (
    <span className={`mq-poster ${glow ? 'mq-poster-glow' : ''}`} aria-hidden="true">
      {item.poster ? (
        <>
          {glow ? <img className="mq-poster-halo" src={item.poster} alt="" /> : null}
          <img className="mq-poster-img" src={item.poster} alt="" loading="lazy" />
        </>
      ) : (
        <span className="mq-poster-blank">
          <Mark className="mq-poster-blank-mark" />
          <span>{item.title}</span>
        </span>
      )}
    </span>
  );
}

/** A link inside the prototype: a real anchor, moved by the shared address. */
export function PageLink({
  page,
  q,
  className,
  current,
  label,
  hidden = false,
  children,
}: {
  page: string;
  q?: Record<string, string>;
  className?: string;
  current?: 'page' | 'true';
  label?: string;
  /** A second link to the same place: out of the tab order and unseen by a screen reader. */
  hidden?: boolean;
  children: ReactNode;
}) {
  const { go } = useNav();
  return (
    <a
      href={`#/${page === 'home' ? '' : page}${q?.id ? `/${q.id}` : ''}`}
      className={className}
      aria-current={current}
      aria-label={label}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      onClick={(event) => {
        event.preventDefault();
        go(page, q);
      }}
    >
      {children}
    </a>
  );
}
export function MediaLink({
  item,
  className,
  label,
  hidden,
  children,
}: {
  item: Item;
  className?: string;
  label?: string;
  hidden?: boolean;
  children?: ReactNode;
}) {
  return (
    <PageLink page="media" q={{ id: item.id }} className={className} label={label} hidden={hidden}>
      {children ?? item.title}
    </PageLink>
  );
}

/** The Status is itself the control. With no entry it is the primary action and reads `add`. */
export function StatusSelect({
  item,
  add = 'Add',
  size = '',
}: {
  item: Item;
  add?: string;
  size?: '' | 'big';
}) {
  const { setStatus } = useEntry(item);
  const status = item.entry?.status;
  const early = !canComplete(item);
  return (
    <span className={`mq-status mq-status-${status ?? 'add'} ${size ? 'mq-status-big' : ''}`}>
      {status ? (
        <span className="mq-status-bulb" aria-hidden="true" />
      ) : (
        <Icon name="plus" className="mq-status-plus" />
      )}
      <select
        aria-label={status ? `Status of ${item.title}` : `Add ${item.title} to my lists`}
        value={status ?? ''}
        onChange={(event) => setStatus(event.target.value as Status)}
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
      <Icon name="chevron" className="mq-status-chevron" />
    </span>
  );
}

/** Can the next Episode, or the Movie, be marked today? */
export function canMark(item: Item) {
  const next = nextUp(item);
  return !!next && next.days <= 0 && item.entry?.status !== 'completed';
}

/** Mark: the next Episode of a Series, or a Movie as watched. Nothing when there is nothing out. */
export function MarkButton({
  item,
  look = 'primary',
}: {
  item: Item;
  /** `primary` and `ghost` carry their words; `bulb` is a round lamp, named for a screen reader. */
  look?: 'primary' | 'ghost' | 'bulb' | 'bulb-ghost';
}) {
  const { mark } = useEntry(item);
  if (!canMark(item)) return null;
  const code = episodeAt(item, item.entry?.watched ?? 0)?.code;
  const round = look.startsWith('bulb');
  return (
    <button
      type="button"
      onClick={mark}
      aria-label={
        item.kind === 'Movie' ? `Mark ${item.title} as watched` : `Mark ${item.title} ${code}`
      }
      title={round ? (item.kind === 'Movie' ? 'Mark as watched' : `Mark ${code}`) : undefined}
      className={
        round
          ? `mq-lamp ${look === 'bulb' ? 'mq-lamp-lit' : ''}`
          : `mq-btn ${look === 'primary' ? 'mq-btn-primary' : ''}`
      }
    >
      <Icon name="check" />
      {round ? null : item.kind === 'Movie' ? 'Mark watched' : `Mark ${code}`}
    </button>
  );
}

/** Everything else an entry can do from a poster: Pause and Remove. */
export function MoreMenu({ item }: { item: Item }) {
  const { open, menu, panelId, toggle, close } = useMenu();
  const { togglePaused, remove } = useEntry(item);
  const { entry } = item;
  if (!entry) return null;
  const run = (act: () => void) => () => {
    close();
    act();
  };
  return (
    <div ref={menu} className="mq-more">
      <button
        type="button"
        aria-label={`More for ${item.title}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="mq-more-button"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="mq-icon" fill="currentColor">
          <circle cx="5" cy="12" r="1.900" />
          <circle cx="12" cy="12" r="1.900" />
          <circle cx="19" cy="12" r="1.900" />
        </svg>
      </button>
      {open ? (
        <div id={panelId} className="mq-pop mq-more-pop">
          {entry.status === 'watching' || entry.status === 'plan_to_watch' ? (
            <button type="button" onClick={run(togglePaused)} className="mq-pop-item">
              <Icon name={entry.paused ? 'play' : 'pause'} />
              {entry.paused ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button type="button" onClick={run(remove)} className="mq-pop-item">
            <Icon name="trash" />
            Remove from my lists
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** The Rating: five stars to press, or one star and the number to read. */
export function Stars({ item, edit = false }: { item: Item; edit?: boolean }) {
  const { rate } = useEntry(item);
  const rating = item.entry?.rating ?? 0;
  if (!edit)
    return rating ? (
      <span className="mq-rated">
        <Star className="mq-star-on" />
        <span className="mq-sr">Rated </span>
        {rating}
      </span>
    ) : null;
  return (
    <fieldset className="mq-stars">
      <legend className="mq-sr">Your rating</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          aria-pressed={rating === n}
          title="Press again for a half star"
          onClick={() => rate(n)}
          className="mq-stars-button"
        >
          <Star />
          {rating >= n - 0.5 ? (
            <Star className={`mq-star-on ${rating >= n ? '' : 'mq-star-half'}`} />
          ) : null}
        </button>
      ))}
    </fieldset>
  );
}

/** Watched Episodes over all of them: a lit bar and the count. */
export function Progress({ item, bare = false }: { item: Item; bare?: boolean }) {
  const all = total(item);
  if (!all || !item.entry) return null;
  const { watched } = item.entry;
  return (
    <span className="mq-progress">
      <span className="mq-progress-track" aria-hidden="true">
        <span style={{ width: `${(watched / all) * 100}%` }} />
      </span>
      {bare ? (
        <span className="mq-sr">
          {watched} of {all} episodes
        </span>
      ) : (
        <span className="mq-progress-count">
          {watched}
          <span aria-hidden="true">/</span>
          <span className="mq-sr"> of </span>
          {all}
        </span>
      )}
    </span>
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
    <fieldset className="mq-switch">
      <legend className="mq-sr">{label}</legend>
      {(Object.keys(options) as K[]).map((key) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => pick(key)}>
          {options[key]}
        </button>
      ))}
    </fieldset>
  );
}

/** A section's name in the display face, with its count in raspberry. */
export function Heading({
  children,
  count,
  id,
}: {
  children: ReactNode;
  count?: number;
  id?: string;
}) {
  return (
    <h2 className="mq-h2" id={id}>
      {children}
      {count != null ? <span className="mq-h2-count">{count}</span> : null}
    </h2>
  );
}

/** One poster of a wall: the poster, its title, a line, then the Status and the rest. */
export function WallCard({
  item,
  line,
  onPoster,
  rank,
}: {
  item: Item;
  line: ReactNode;
  /** What sits on the poster's lower edge: the Mark lamp, the progress. */
  onPoster?: ReactNode;
  rank?: number;
}) {
  return (
    <li className="mq-card">
      {rank ? (
        <span className="mq-card-rank" aria-hidden="true">
          {rank}
        </span>
      ) : null}
      <div className="mq-card-art">
        <MediaLink item={item} label={item.title} className="mq-card-poster">
          <Poster item={item} />
        </MediaLink>
        {onPoster}
      </div>
      <MediaLink item={item} hidden className="mq-card-title" />
      <p className="mq-card-line">{line}</p>
      <div className="mq-card-controls">
        <StatusSelect item={item} />
        <MoreMenu item={item} />
      </div>
    </li>
  );
}
