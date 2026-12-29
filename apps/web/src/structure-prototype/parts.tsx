// PROTOTYPE, throwaway: controls every structure uses (issue #458). Layouts stay in each variant.
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { useMenu } from '../lib/useMenu';
import { Icon } from '../navigation-prototype/parts';
import {
  allAired,
  dateIn,
  dateText,
  type Dated,
  episodeAt,
  home,
  isAired,
  type Item,
  nextUp,
  type Status,
  statuses,
  statusNames,
  store,
  total,
} from './store';

export interface Place {
  page: string;
  /** The address query: filters, sort, view, media id. */
  q: Record<string, string>;
}
export interface Nav extends Place {
  confirmRemove: boolean;
  go: (page: string, q?: Record<string, string>) => void;
  set: (q: Record<string, string>) => void;
  toast: (text: string, undo?: () => void) => void;
}
export const NavContext = createContext<Nav | null>(null);
export function useNav() {
  const nav = useContext(NavContext);
  if (!nav) throw new Error('No NavContext');
  return nav;
}
export const useItems = () => useSyncExternalStore(store.subscribe, store.get);

export const wrap = 'mx-auto w-full max-w-6xl px-screenPadding';
export const ring =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentInk';
export const plain = `cursor-pointer rounded-[10px] border border-border px-md py-[6px] text-sm font-semibold hover:bg-surfaceAlt ${ring}`;

const pill: Record<Status, string> = {
  plan_to_watch: 'bg-status-plan_to_watch-bg text-status-plan_to_watch-fg',
  watching: 'bg-status-watching-bg text-status-watching-fg',
  completed: 'bg-status-completed-bg text-status-completed-fg',
  dropped: 'bg-status-dropped-bg text-status-dropped-fg',
};

export function H1({ children }: { children: React.ReactNode }) {
  return <h1 className="text-[26px] leading-tight font-bold tracking-tight">{children}</h1>;
}
export function H2({ children, note }: { children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <h2 className="text-lg font-bold">
      {children}
      {note != null ? <span className="ml-sm font-semibold text-textMeta">{note}</span> : null}
    </h2>
  );
}

export function Poster({ item, className }: { item: Item; className: string }) {
  return item.poster ? (
    <img
      src={item.poster}
      alt=""
      loading="lazy"
      className={`aspect-[2/3] shrink-0 bg-surfaceAlt object-cover ${className}`}
    />
  ) : (
    <div
      aria-hidden="true"
      className={`flex aspect-[2/3] shrink-0 items-end overflow-hidden bg-surfaceAlt p-[4px] text-[10px] leading-tight font-bold text-textMeta ${className}`}
    >
      {item.title}
    </div>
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
      className={`cursor-pointer text-left ${ring} ${className}`}
    >
      {children ?? item.title}
    </button>
  );
}

export function useActions(item: Item) {
  const { toast, confirmRemove } = useNav();
  const [asking, setAsking] = useState(false);
  const before = item.entry;
  const undo = () => store.change(item.id, before);
  const removeNow = () => {
    store.change(item.id, null);
    toast(`${item.title} removed from your lists`, confirmRemove ? undefined : undo);
  };
  return {
    setStatus(status: Status) {
      const watched = status === 'completed' ? total(item) : (before?.watched ?? 0);
      store.change(item.id, { status, watched });
      if (!before) toast(`${item.title} added as ${statusNames[status]}`);
    },
    mark() {
      if (!before) return;
      const next = episodeAt(item, before.watched);
      if (item.kind === 'Movie') {
        store.change(item.id, { status: 'completed' });
        toast(`${item.title} is Completed`, undo);
      } else if (next) {
        store.change(item.id, { status: 'watching', watched: before.watched + 1 });
        toast(`${item.title} ${next.code} marked`, undo);
      }
    },
    remove: () => (confirmRemove ? setAsking(true) : removeNow()),
    dialog: asking ? (
      <Confirm title={item.title} close={() => setAsking(false)} remove={removeNow} />
    ) : null,
  };
}

function Confirm({
  title,
  close,
  remove,
}: {
  title: string;
  close: () => void;
  remove: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => box.current?.showModal(), []);
  return (
    <dialog
      ref={box}
      onClose={close}
      className="m-auto w-[380px] max-w-[90vw] rounded bg-surface p-lg text-left text-base font-normal text-textPrimary backdrop:bg-overlay"
    >
      <h2 className="text-lg font-bold">Remove {title} from your lists?</h2>
      <p className="mt-sm text-textSecondary">
        Its status, rating, notes and watched episodes are erased.
      </p>
      <div className="mt-lg flex justify-end gap-sm">
        <button type="button" className={plain} onClick={close}>
          Cancel
        </button>
        <button
          type="button"
          className={`${plain} text-danger`}
          onClick={() => {
            close();
            remove();
          }}
        >
          Remove
        </button>
      </div>
    </dialog>
  );
}

/** The Status pill is itself the control. With no entry it reads "Add". */
export function StatusSelect({
  item,
  className = 'w-[132px]',
}: {
  item: Item;
  className?: string;
}) {
  const { setStatus } = useActions(item);
  const status = item.entry?.status;
  const early = item.kind === 'Series' ? !allAired(item) : (item.outIn ?? 0) > 0;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center rounded-[10px] text-sm font-semibold ${status ? pill[status] : 'bg-accent text-accentText'} ${className}`}
    >
      <select
        aria-label={status ? `Status of ${item.title}` : `Add ${item.title}`}
        value={status ?? ''}
        onChange={(e) => setStatus(e.target.value as Status)}
        className={`h-9 w-full cursor-pointer appearance-none rounded-[10px] bg-transparent pr-[26px] pl-[10px] ${ring}`}
      >
        {status ? null : (
          <option value="" disabled>
            Add
          </option>
        )}
        {statuses.map((s) => (
          <option
            key={s}
            value={s}
            disabled={s === 'completed' && early}
            className="bg-surface text-textPrimary"
          >
            {statusNames[s]}
            {s === 'completed' && early ? ' (not all out yet)' : ''}
          </option>
        ))}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 12 12"
        className="pointer-events-none absolute right-[8px] size-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M2.500 4.500L6 8l3.500-3.500" />
      </svg>
    </span>
  );
}

export function MarkButton({ item, wide = false }: { item: Item; wide?: boolean }) {
  const { mark } = useActions(item);
  const next = nextUp(item);
  if (!next || next.days > 0) return null;
  const plan = item.entry?.status === 'plan_to_watch' && item.kind === 'Series';
  const code = episodeAt(item, item.entry?.watched ?? 0)?.code;
  return (
    <button
      type="button"
      onClick={mark}
      aria-label={
        item.kind === 'Movie' ? `Mark ${item.title} as watched` : `Mark ${item.title} ${code}`
      }
      className={`${plain} inline-flex shrink-0 items-center justify-center gap-[6px] whitespace-nowrap ${wide ? 'w-full' : ''}`}
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 text-success" fill="none">
        <path d="M3 8.500l3.500 3.500L13 4.500" stroke="currentColor" strokeWidth="2.200" />
      </svg>
      {plan ? 'Mark S1 E1' : 'Mark'}
    </button>
  );
}

/** Everything else a row can do, for a mouse and for a finger. */
export function MoreMenu({ item, status = false }: { item: Item; status?: boolean }) {
  const { open, menu, panelId, toggle, close } = useMenu();
  const { remove, setStatus, dialog } = useActions(item);
  const { entry } = item;
  if (!entry) return null;
  const option =
    'cursor-pointer rounded-[8px] px-md py-sm text-left text-sm font-semibold hover:bg-surfaceAlt disabled:cursor-default disabled:opacity-40';
  const run = (act: () => void) => () => {
    close();
    act();
  };
  return (
    <div ref={menu} className="relative shrink-0">
      <button
        type="button"
        aria-label={`More for ${item.title}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className={`flex size-9 cursor-pointer items-center justify-center rounded-full text-textMeta hover:bg-surfaceAlt hover:text-textPrimary ${ring}`}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="currentColor">
          <circle cx="3" cy="8" r="1.500" />
          <circle cx="8" cy="8" r="1.500" />
          <circle cx="13" cy="8" r="1.500" />
        </svg>
      </button>
      {open ? (
        <div
          id={panelId}
          className="absolute top-full right-0 z-40 flex w-52 flex-col rounded border border-border bg-surface p-sm shadow-lg"
        >
          {status
            ? statuses
                .filter((s) => s !== entry.status)
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={
                      s === 'completed' &&
                      (item.kind === 'Series' ? !allAired(item) : (item.outIn ?? 0) > 0)
                    }
                    onClick={run(() => setStatus(s))}
                    className={option}
                  >
                    Move to {statusNames[s]}
                  </button>
                ))
            : null}
          {entry.status === 'watching' || entry.status === 'plan_to_watch' ? (
            <button
              type="button"
              onClick={run(() => store.change(item.id, { paused: !entry.paused }))}
              className={option}
            >
              {entry.paused ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button type="button" onClick={run(remove)} className={`${option} text-danger`}>
            Remove from my lists
          </button>
        </div>
      ) : null}
      {dialog}
    </div>
  );
}

export function Stars({ item, edit = false }: { item: Item; edit?: boolean }) {
  const rating = item.entry?.rating ?? 0;
  if (!edit)
    return rating ? (
      <span className="font-semibold whitespace-nowrap tabular-nums">
        <span className="text-star">★</span> {rating}
      </span>
    ) : (
      <span className="text-textMeta">–</span>
    );
  return (
    <fieldset className="flex">
      <legend className="sr-only">Your rating</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} stars`}
          aria-pressed={rating === n}
          onClick={() => store.change(item.id, { rating: rating === n ? n - 0.5 : n })}
          title="Click again for a half star"
          className={`size-9 cursor-pointer text-2xl leading-none ${rating >= n ? 'text-star' : rating >= n - 0.5 ? 'bg-linear-to-r from-star from-50% to-starEmpty to-50% bg-clip-text text-transparent' : 'text-starEmpty'} ${ring}`}
        >
          ★
        </button>
      ))}
    </fieldset>
  );
}

export function Progress({ item, bar = true }: { item: Item; bar?: boolean }) {
  const all = total(item);
  if (!all || !item.entry) return <span className="text-textMeta">–</span>;
  const { watched } = item.entry;
  return (
    <span className="flex items-center gap-sm text-sm tabular-nums">
      {bar ? (
        <span
          aria-hidden="true"
          className="h-1.5 min-w-10 flex-1 overflow-hidden rounded-full bg-surfaceAlt"
        >
          <span className="block h-full bg-accent" style={{ width: `${(watched / all) * 100}%` }} />
        </span>
      ) : null}
      <span className="whitespace-nowrap text-textMeta">
        {watched}/{all}
      </span>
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
    <fieldset className="flex shrink-0 rounded-[10px] bg-surfaceAlt p-[3px]">
      <legend className="sr-only">{label}</legend>
      {(Object.keys(options) as K[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => pick(key)}
          className={`cursor-pointer rounded-[8px] px-md py-[5px] text-sm font-semibold ${ring} ${value === key ? 'bg-surface text-textPrimary shadow-sm' : 'text-textSecondary hover:text-textPrimary'}`}
        >
          {options[key]}
        </button>
      ))}
    </fieldset>
  );
}

/** The Timeline by month, the same in every structure. */
export function Month({ rows }: { rows: Dated[] }) {
  const [shift, setShift] = useState(0);
  const today = new Date();
  const first = new Date(today.getFullYear(), today.getMonth() + shift, 1);
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => i - lead + 1);
  const on = (d: number) =>
    rows.filter(
      (r) =>
        dateIn(r.days).toDateString() ===
        new Date(first.getFullYear(), first.getMonth(), d).toDateString(),
    );
  return (
    <div>
      <div className="mb-sm flex items-center gap-sm">
        <button
          type="button"
          aria-label="Previous month"
          className={plain}
          onClick={() => setShift(shift - 1)}
        >
          ←
        </button>
        <span className="min-w-36 text-center font-bold">
          {first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </span>
        <button
          type="button"
          aria-label="Next month"
          className={plain}
          onClick={() => setShift(shift + 1)}
        >
          →
        </button>
      </div>
      <div className="grid grid-cols-7 border-t border-l border-border">
        {cells.map((d) => (
          <div
            key={d}
            className="min-h-16 min-w-0 border-r border-b border-border p-[4px] text-xs min-[900px]:min-h-24"
          >
            {d > 0 && d <= length ? (
              <>
                <span
                  className={
                    shift === 0 && d === today.getDate()
                      ? 'rounded-full bg-accent px-[6px] font-bold text-accentText'
                      : 'text-textMeta'
                  }
                >
                  {d}
                </span>
                {on(d).map((r) => (
                  <MediaLink
                    key={r.item.id}
                    item={r.item}
                    className="mt-[3px] block w-full truncate rounded-[5px] bg-surfaceAlt px-[4px] py-[2px] font-semibold hover:underline"
                  />
                ))}
              </>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EpisodeCheck({ item, index }: { item: Item; index: number }) {
  const { toast } = useNav();
  const watched = item.entry?.watched ?? 0;
  const aired = isAired(item, index);
  const before = item.entry;
  return (
    <input
      type="checkbox"
      aria-label={`Watched ${episodeAt(item, index)?.code}`}
      checked={index < watched}
      disabled={!aired}
      onChange={() => {
        const next = index < watched ? index : index + 1;
        store.change(item.id, {
          watched: next,
          status: next === total(item) ? 'completed' : 'watching',
        });
        if (Math.abs(next - watched) > 1)
          toast('The earlier ones changed too (the app would ask first)', () =>
            store.change(item.id, before),
          );
      }}
      className="size-5 shrink-0 cursor-pointer accent-accent disabled:cursor-default"
    />
  );
}

export const facts = (i: Item) =>
  [
    i.kind,
    i.year,
    i.minutes ? `${Math.floor(i.minutes / 60)}h ${i.minutes % 60}m` : null,
    i.seasons.length ? `${i.seasons.length} season${i.seasons.length > 1 ? 's' : ''}` : null,
    i.run,
  ]
    .filter(Boolean)
    .join(' · ');

export const outText = (days: number) => (days > 0 ? `Out ${dateText(days)}` : dateText(days));

export function Header({ links }: { links: [string, string][] }) {
  const { page, go, set, q } = useNav();
  const { open, menu, panelId, toggle } = useMenu();
  const search = (query: string) =>
    page === 'search' ? set({ q: query }) : go('search', { q: query });
  const all: [string, string][] = [['home', 'Home'], ...links];
  const icon = (key: string) => (key === 'lists' ? 'library' : key);
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className={`${wrap} flex items-center gap-md min-[900px]:gap-lg`}>
          <button
            type="button"
            aria-label="Home"
            onClick={() => go('home')}
            className={`shrink-0 cursor-pointer py-sm ${ring}`}
          >
            <img src="/favicon.svg" alt="" className="size-9 rounded-[8px] min-[900px]:hidden" />
            <img
              src="/logo-on-light-amber-small.svg"
              alt=""
              className="hidden h-6 min-[900px]:block dark:hidden"
            />
            <img
              src="/logo-on-dark-transparent-small.svg"
              alt=""
              className="hidden h-6 dark:min-[900px]:block"
            />
          </button>
          <nav aria-label="Pages" className="hidden gap-lg min-[900px]:flex">
            {links.map(([key, name]) => (
              <button
                key={key}
                type="button"
                aria-current={page === key ? 'page' : undefined}
                onClick={() => go(key)}
                className={`-mb-px cursor-pointer border-b-2 py-lg text-[15px] font-semibold ${ring} ${page === key ? 'border-accent text-textPrimary' : 'border-transparent text-textSecondary hover:text-textPrimary'}`}
              >
                {name}
              </button>
            ))}
          </nav>
          <search className="my-sm flex min-w-0 flex-1 items-center gap-sm rounded border border-controlBorder bg-surfaceAlt px-md focus-within:outline-2 focus-within:outline-accentInk">
            <Icon name="search" className="size-5 text-textMeta" />
            <input
              type="search"
              aria-label="Search for a movie or series"
              placeholder="Search"
              value={page === 'search' ? (q.q ?? '') : ''}
              onFocus={() => page !== 'search' && search('')}
              onChange={(e) => search(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-sm outline-none placeholder:text-textMeta"
            />
          </search>
          <button
            type="button"
            aria-label="Send feedback"
            className={`flex h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center gap-sm rounded-full text-sm font-semibold text-textSecondary hover:text-textPrimary ${ring}`}
          >
            <Icon name="feedback" className="size-5" />
            <span className="hidden min-[1100px]:inline">Send feedback</span>
          </button>
          <div ref={menu} className="relative shrink-0">
            <button
              type="button"
              aria-label="Account menu, camille"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={toggle}
              className={`flex size-10 cursor-pointer items-center justify-center rounded-full bg-[#2B1433] font-semibold text-[#F5C518] ${ring}`}
            >
              C
            </button>
            {open ? (
              <div
                id={panelId}
                className="absolute top-full right-0 mt-sm w-52 rounded border border-border bg-surface p-lg text-sm shadow-lg"
              >
                camille
                <br />
                Today's fields and Sign out
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <nav
        aria-label="Pages"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface min-[900px]:hidden"
      >
        {all.map(([key, name]) => (
          <button
            key={key}
            type="button"
            aria-current={page === key ? 'page' : undefined}
            onClick={() => go(key)}
            className={`flex h-14 min-w-0 flex-auto cursor-pointer flex-col items-center justify-center gap-[2px] ${ring} ${page === key ? 'text-accentInk' : 'text-textMeta'}`}
          >
            <Icon name={icon(key)} />
            <span className="text-[10px] font-semibold">{name}</span>
          </button>
        ))}
      </nav>
    </>
  );
}

/** Pages this prototype isn't about, and the empty Home. */
export function Other() {
  const { page, q } = useNav();
  const items = useItems();
  if (page === 'search') {
    const query = (q.q ?? '').trim().toLowerCase();
    const found = query
      ? items.filter((i) => i.title.toLowerCase().includes(query))
      : trending(items);
    return (
      <>
        <H1>{query ? `Results for “${q.q}”` : 'Trending this week'}</H1>
        {found.length ? (
          <Results items={found} />
        ) : (
          <p className="mt-md text-textSecondary">Only 53 titles here. Try “the” or “dune”.</p>
        )}
      </>
    );
  }
  return (
    <>
      <H1>{page === 'friends' ? 'Friends' : 'Recommendations'}</H1>
      <p className="mt-md max-w-[60ch] text-textSecondary">
        On the phone app for now, and coming to the web.
      </p>
    </>
  );
}
const trending = (items: Item[]) =>
  [
    'sinners',
    'the-pitt',
    'one-battle-after-another',
    'adolescence',
    'anora',
    'severance',
    'dune-part-three',
    'silo',
  ].flatMap((id) => items.filter((i) => i.id === id));
function Results({ items }: { items: Item[] }) {
  return (
    <ul className="mt-md">
      {items.map((i) => (
        <li
          key={i.id}
          className="-mx-sm flex items-center gap-md rounded-[12px] p-sm hover:bg-surfaceAlt"
        >
          <MediaLink item={i} className="flex min-w-0 flex-1 items-center gap-md">
            <Poster item={i} className="w-14 rounded-[8px]" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{i.title}</span>
              <span className="block truncate text-sm text-textSecondary">
                {i.kind} · {i.year}
              </span>
            </span>
          </MediaLink>
          <StatusSelect item={i} />
          <MoreMenu item={i} />
        </li>
      ))}
    </ul>
  );
}
export function EmptyHome() {
  return (
    <>
      <H1>Trending this week</H1>
      <p className="mt-xs text-textSecondary">
        Add what you're watching, and this page fills with what's next.
      </p>
      <Results items={trending(useItems())} />
    </>
  );
}
export function useHome() {
  const items = useItems();
  return { ...home(items), isEmpty: !items.some((i) => i.entry && i.entry.status !== 'dropped') };
}
export function useMediaItem() {
  const { q } = useNav();
  const items = useItems();
  return items.find((i) => i.id === q.id) ?? items[0];
}
