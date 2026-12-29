// PROTOTYPE, throwaway: the pieces every Matinee page uses. The look is in style.css.
import { type MouseEvent, type ReactNode, useState } from 'react';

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
      <rect x="4" y="4" width="6.500" height="9" rx="1.800" />
      <rect x="13.500" y="4" width="6.500" height="9" rx="1.800" />
      <path d="M4.500 17h5.500M14 17h5.500M4.500 20h3.500M14 20h3.500" />
    </>
  ),
  table: <path d="M4 6.500h16M4 12h16M4 17.500h16" />,
  days: (
    <>
      <circle cx="5.500" cy="6.500" r="1.300" />
      <circle cx="5.500" cy="12" r="1.300" />
      <circle cx="5.500" cy="17.500" r="1.300" />
      <path d="M10 6.500h10M10 12h10M10 17.500h10" />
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
      className={`mn-icon ${className}`}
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

/** A 2:3 poster. With no picture: the wash and the title, set like a programme. */
export function Poster({ item, className = '' }: { item: Item; className?: string }) {
  return item.poster ? (
    <img src={item.poster} alt="" className={`mn-poster ${className}`} />
  ) : (
    <span aria-hidden="true" className={`mn-poster mn-poster-none ${className}`}>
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
      className={`mn-link ${className}`}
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

/** `hero`: the one big button of the page. `pill`: in a row. `round`: only the tick, on a poster. */
export function MarkButton({
  item,
  look = 'pill',
  className = '',
}: {
  item: Item;
  look?: 'hero' | 'pill' | 'round';
  className?: string;
}) {
  const { mark } = useEntry(item);
  const what = markable(item);
  if (!what) return null;
  const looks = {
    hero: 'mn-btn mn-btn-primary mn-btn-lg',
    pill: 'mn-btn mn-btn-soft mn-mark',
    round: 'mn-round mn-round-primary',
  };
  return (
    <button
      type="button"
      onClick={mark}
      aria-label={what.name}
      title={look === 'round' ? what.text : undefined}
      className={`${looks[look]} ${className}`}
    >
      <Icon name="check" />
      {look === 'round' ? null : <span>{look === 'hero' ? what.text : 'Mark'}</span>}
    </button>
  );
}

/**
 * The Status pill is the control: it opens the four Statuses and, for an entry, Pause and Remove.
 * With no entry it reads "Add".
 */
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
    const right = pill.left + 244 > window.innerWidth ? 'mn-pop-right' : '';
    const up = pill.bottom + 330 > floor && pill.top > 420 ? 'mn-pop-up' : '';
    setPlace(`${right} ${up}`);
    toggle();
  };
  const canPause = entry?.status === 'watching' || entry?.status === 'plan_to_watch';
  return (
    <div ref={menu} className={`mn-menu ${wide ? 'mn-menu-wide' : ''}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={
          entry ? `${item.title}: ${statusNames[entry.status]}, change` : `Add ${item.title}`
        }
        onClick={onToggle}
        className={`mn-status mn-status-${entry ? entry.status : 'add'}`}
      >
        {entry ? (
          entry.paused ? (
            <Icon name="pause" />
          ) : (
            <span className="mn-status-dot" />
          )
        ) : (
          <Icon name="plus" />
        )}
        <span className="mn-status-name">{entry ? statusNames[entry.status] : 'Add'}</span>
        <Icon name="down" className="mn-status-arrow" />
      </button>
      {open ? (
        <div id={panelId} className={`mn-pop ${place}`}>
          <p className="mn-pop-title">{entry ? 'Move to' : 'Add as'}</p>
          {statuses.map((s: Status) => {
            const early = s === 'completed' && !canComplete(item);
            return (
              <button
                key={s}
                type="button"
                disabled={early}
                aria-current={entry?.status === s ? 'true' : undefined}
                onClick={run(() => setStatus(s))}
                className="mn-pop-item"
              >
                <span className={`mn-status-dot mn-dot-${s}`} />
                <span>
                  {statusNames[s]}
                  {early ? <small> · not all out yet</small> : null}
                </span>
                {entry?.status === s ? <Icon name="check" /> : null}
              </button>
            );
          })}
          {entry && extras ? (
            <>
              <hr />
              {canPause ? (
                <button type="button" onClick={run(togglePaused)} className="mn-pop-item">
                  <Icon name={entry.paused ? 'play' : 'pause'} />
                  <span>{entry.paused ? 'Resume' : 'Pause'}</span>
                </button>
              ) : null}
              <button type="button" onClick={run(remove)} className="mn-pop-item mn-danger">
                <Icon name="remove" />
                <span>Remove from my lists</span>
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function Progress({ item, words = false }: { item: Item; words?: boolean }) {
  const all = total(item);
  if (!all || !item.entry) return null;
  const { watched } = item.entry;
  return (
    <span className="mn-progress">
      <span aria-hidden="true" className="mn-bar">
        <span style={{ width: `${(watched / all) * 100}%` }} />
      </span>
      <span className="mn-progress-count">
        {words ? `${watched} of ${all} watched` : `${watched}/${all}`}
      </span>
    </span>
  );
}

const star =
  'M12 3.200l2.700 5.600 6.100.8-4.500 4.200 1.150 6-5.450-3-5.450 3 1.150-6-4.500-4.200 6.100-.8z';
function Star({ fill, step }: { fill: 'full' | 'half' | 'none'; step: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`mn-star mn-star-${step}`}>
      <path d={star} className="mn-star-empty" />
      {fill === 'none' ? null : (
        <path d={star} className={`mn-star-full ${fill === 'half' ? 'mn-star-half' : ''}`} />
      )}
    </svg>
  );
}

/** The Rating as written: one star and the number. */
export function Rated({ item }: { item: Item }) {
  const rating = item.entry?.rating;
  if (!rating) return <span className="mn-none">Not rated</span>;
  return (
    <span className="mn-rated">
      <Star fill="full" step={3} />
      {rating}
    </span>
  );
}

/** The Rating as five buttons; the same star again gives the half below it. */
export function Stars({ item }: { item: Item }) {
  const { rate } = useEntry(item);
  const rating = item.entry?.rating ?? 0;
  return (
    <fieldset className="mn-stars">
      <legend className="mn-sr">Your rating{rating ? `: ${rating}` : ''}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          aria-pressed={rating === n}
          title="Click again for a half star"
          onClick={() => rate(n)}
        >
          <Star fill={rating >= n ? 'full' : rating >= n - 0.5 ? 'half' : 'none'} step={n} />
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
    <fieldset className="mn-switch">
      <legend className="mn-sr">{label}</legend>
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
    <li className="mn-card">
      <div className="mn-card-art">
        <MediaLink item={item} label={item.title} className="mn-card-poster">
          <Poster item={item} />
        </MediaLink>
        <MarkButton item={item} look="round" className="mn-card-mark" />
      </div>
      <MediaLink item={item} className="mn-card-title" />
      <p className="mn-card-note">
        {typeof note === 'string' ? <span className="mn-clip">{note}</span> : note}
      </p>
      {tracked ? <Progress item={item} /> : null}
      <StatusMenu item={item} wide />
    </li>
  );
}
