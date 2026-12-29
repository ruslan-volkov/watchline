// PROTOTYPE, throwaway: what every page of the "programme" direction is set with.
import {
  airsIn,
  canComplete,
  type Dated,
  dateIn,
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

/** True when the person pressed Search, so its input takes the focus. A screenshot doesn't set it. */
export const arrive = { typing: false };

/** A poster: in colour once it is out, in one ink before that. `days` dates an Episode. */
export function Plate({
  item,
  days,
  className = '',
}: {
  item: Item;
  days?: number;
  className?: string;
}) {
  const ahead = (days ?? airsIn(item, 0)) > 0;
  return (
    <span className={`p-plate ${ahead ? 'p-one-ink' : ''} ${className}`}>
      {item.poster ? (
        <img src={item.poster} alt="" loading="lazy" />
      ) : (
        <span aria-hidden="true" className="p-no-poster">
          {item.title}
        </span>
      )}
    </span>
  );
}

export function MediaLink({
  item,
  className = '',
  children,
}: {
  item: Item;
  className?: string;
  children?: React.ReactNode;
}) {
  const { go } = useNav();
  return (
    <button
      type="button"
      onClick={() => go('media', { id: item.id })}
      className={`p-link ${className}`}
    >
      {children ?? item.title}
    </button>
  );
}

export const Leader = () => <span aria-hidden="true" className="p-leader" />;

const Tick = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="p-tick">
    <rect x="1" y="1" width="14" height="14" />
    <path d="M4 8.200 7 11.500 14.500 1.500" />
  </svg>
);

/** The box to tick in the programme: the next Episode, or the Movie. Nothing before it is out. */
export function MarkButton({ item, solid = false }: { item: Item; solid?: boolean }) {
  const { mark } = useEntry(item);
  const next = nextUp(item);
  if (!next || next.days > 0) return null;
  const code = item.kind === 'Movie' ? null : episodeAt(item, item.entry?.watched ?? 0)?.code;
  const starting = item.entry?.status === 'plan_to_watch' && code;
  return (
    <button
      type="button"
      onClick={mark}
      aria-label={code ? `Mark ${item.title} ${code}` : `Mark ${item.title} as watched`}
      className={`p-button ${solid ? 'p-solid' : ''}`}
    >
      <Tick />
      Mark{solid && code ? ` ${code}` : starting ? ` ${code}` : ''}
    </button>
  );
}

export function Progress({ item, words = false }: { item: Item; words?: boolean }) {
  const all = total(item);
  if (!all || !item.entry) return <span className="p-none">–</span>;
  const { watched } = item.entry;
  return (
    <span className="p-progress">
      <span aria-hidden="true" className="p-measure">
        <span style={{ width: `${(watched / all) * 100}%` }} />
      </span>
      <span className="p-figures">
        {watched} of {all}
        {words ? ' episodes' : ''}
      </span>
    </span>
  );
}

/** The printer's mark for a Status: an empty, half or full dot, or a cross. */
export function StatusMark({ status, paused }: { status: Status; paused?: boolean }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className="p-status-mark">
      {paused ? (
        <path d="M3.500 1.500v9M8.500 1.500v9" className="p-stroke" />
      ) : status === 'dropped' ? (
        <path d="m2 2 8 8M10 2l-8 8" className="p-stroke" />
      ) : (
        <>
          <circle cx="6" cy="6" r="4.800" className="p-stroke" />
          {status === 'watching' ? <path d="M6 1.200a4.800 4.800 0 0 1 0 9.600z" /> : null}
          {status === 'completed' ? <circle cx="6" cy="6" r="4.800" /> : null}
        </>
      )}
    </svg>
  );
}

/** The Status, typeset, and itself the control. With no entry it reads "Add". */
export function StatusSelect({ item, large = false }: { item: Item; large?: boolean }) {
  const { setStatus } = useEntry(item);
  const { entry } = item;
  const early = !canComplete(item);
  return (
    <span className={`p-status ${large ? 'p-status-large' : ''} ${entry ? '' : 'p-status-add'}`}>
      {entry ? <StatusMark status={entry.status} paused={entry.paused} /> : null}
      <select
        aria-label={
          entry
            ? `Status of ${item.title}${entry.paused ? ', paused' : ''}`
            : `Add ${item.title} to your lists`
        }
        value={entry?.status ?? ''}
        onChange={(e) => setStatus(e.target.value as Status)}
      >
        {entry ? null : (
          <option value="" disabled>
            Add
          </option>
        )}
        {statuses.map((s) => (
          <option key={s} value={s} disabled={s === 'completed' && early}>
            {statusNames[s]}
            {s === 'completed' && early ? ' (not all out yet)' : ''}
          </option>
        ))}
      </select>
      <svg viewBox="0 0 12 12" aria-hidden="true" className="p-caret">
        <path d="M2.500 4.500 6 8l3.500-3.500" />
      </svg>
    </span>
  );
}

export const canPause = (item: Item) =>
  item.entry?.status === 'watching' || item.entry?.status === 'plan_to_watch';

/** What else a row can do. */
export function MoreMenu({ item }: { item: Item }) {
  const { open, menu, panelId, toggle, close } = useMenu();
  const { mark, togglePaused, remove } = useEntry(item);
  if (!item.entry) return null;
  const next = nextUp(item);
  const run = (act: () => void) => () => {
    close();
    act();
  };
  return (
    <div ref={menu} className="p-more">
      <button
        type="button"
        aria-label={`More for ${item.title}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="p-more-button"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="3" cy="8" r="1.500" />
          <circle cx="8" cy="8" r="1.500" />
          <circle cx="13" cy="8" r="1.500" />
        </svg>
      </button>
      {open ? (
        <div id={panelId} className="p-menu">
          {next && next.days <= 0 && canPause(item) ? (
            <button type="button" onClick={run(mark)}>
              {item.kind === 'Movie'
                ? 'Mark as watched'
                : `Mark ${episodeAt(item, item.entry.watched)?.code}`}
            </button>
          ) : null}
          {canPause(item) ? (
            <button type="button" onClick={run(togglePaused)}>
              {item.entry.paused ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button type="button" onClick={run(remove)}>
            Remove from my lists
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Words to pick one from, the picked one struck with the highlighter. */
export function Choice<K extends string>({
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
    <fieldset className="p-choice">
      <legend className="p-hidden">{label}</legend>
      {(Object.keys(options) as K[]).map((key) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => pick(key)}>
          <span>{options[key]}</span>
        </button>
      ))}
    </fieldset>
  );
}

const say = (days: number, parts: Intl.DateTimeFormatOptions) =>
  dateIn(days).toLocaleDateString('en-US', parts);
export const weekday = (days: number) => say(days, { weekday: 'long' });
export const monthName = (days: number) => say(days, { month: 'long' });
export const dayNumber = (days: number) => dateIn(days).getDate();
export const longDate = (days: number) =>
  say(days, { month: 'long', day: 'numeric', year: 'numeric' });

/** "S2 E6 · Attila" with the Episode's name in italics. */
export function Line({ d }: { d: Dated }) {
  const [code, ...name] = d.line.split(' · ');
  return (
    <span className="p-line">
      {code}
      {name.length ? <i>{name.join(' · ')}</i> : null}
    </span>
  );
}
