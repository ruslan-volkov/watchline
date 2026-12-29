// PROTOTYPE, throwaway: Matinee II's Home. "Tonight" is the hero and holds a whole day: one title
// as F drew it, several as a bill of equal posters, each with its own Mark. Then the Timeline day
// by day on a dotted line, one date over everything out that day, and Catch-up in a card at the
// side. As a month: the year line (a busy day is one deck of posters), or shelves on a phone.
import { type CSSProperties, useEffect, useRef, useState } from 'react';

import {
  type Dated,
  dateIn,
  home,
  type Item,
  Mark,
  searchTitles,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import {
  Icon,
  MarkButton,
  MediaLink,
  Poster,
  PosterCard,
  Progress,
  SeasonDots,
  Switch,
  useStickyTop,
} from './parts';

const dayText = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const longDay = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const shortDate = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(dateIn(days).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  });
const weekDay = (days: number) =>
  `${dateIn(days).toLocaleDateString('en-US', { weekday: 'short' })} ${dateIn(days).getDate()}`;
const spokenDay = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const spoken = (r: Dated) => `${r.item.title}, ${spokenDay(r.days)}`;
const titles = (n: number) => `${n} title${n > 1 ? 's' : ''}`;

/** A day and everything dated that day. Same-day titles go by name: no title outranks another. */
type DayGroup = { days: number; rows: Dated[] };
function byDay(rows: Dated[]) {
  const groups: DayGroup[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && last.days === row.days) last.rows.push(row);
    else groups.push({ days: row.days, rows: [row] });
  }
  for (const g of groups) g.rows.sort((a, b) => a.item.title.localeCompare(b.item.title));
  return groups;
}

/**
 * Only for looking at other counts: `today=9` in the address puts that many titles out today (0 to
 * 9) and `later=8` puts that many on one day, 38 days from now (up to 8; `in=3` moves that day to 3
 * days from now). Nothing is stored.
 */
const demoToday = [
  'slow-horses',
  'severance',
  'silo',
  'the-pitt',
  'dune-part-three',
  'hacks',
  'avengers-doomsday',
  'the-bear',
  'andor',
];
const demoLater = [
  'ice-age-boiling-point',
  'godzilla-x-kong-supernova',
  'the-legend-of-zelda',
  'spider-man-beyond-the-spider-verse',
  'shrek-5',
  'the-batman-part-ii',
  'frozen-3',
  'avengers-secret-wars',
];
function useDays() {
  const { q } = useNav();
  const items = useItems();
  const today = q.today ? Number(q.today) : null;
  const later = q.later ? Number(q.later) : null;
  const moved = items.map((i) => {
    const t = demoToday.indexOf(i.id);
    const l = demoLater.indexOf(i.id);
    if (today !== null && t >= 0)
      return { ...i, outIn: t < today ? 0 : i.outIn === 0 ? 2 : i.outIn };
    if (later !== null && l >= 0 && l < later) return { ...i, outIn: Number(q.in ?? 38) };
    return i;
  });
  return {
    ...home(moved),
    isEmpty: !items.some((i) => i.entry && i.entry.status !== 'dropped'),
  };
}

/** The logo's mark, whole and in its own colours, as a watermark on the hero's wash. */
export function HeroMark() {
  return (
    <>
      <Mark ground="light" className="mn-hero-mark mn-on-light" />
      <Mark ground="dark" className="mn-hero-mark mn-on-dark" />
    </>
  );
}

function ViewSwitch() {
  const { q, set } = useNav();
  return (
    <Switch
      label="Timeline as"
      options={{ list: ['Days', 'days'], month: ['Months', 'months'] }}
      value={q.view === 'month' ? 'month' : 'list'}
      pick={(view) => set({ view: view === 'list' ? '' : view })}
    />
  );
}

const listed = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const outText = (days: number, n: number) => {
  const when = days === 0 ? 'today' : whenText(days).toLowerCase();
  return n > 1 ? `${n} out ${when}` : `Out ${when}`;
};

/** One title of the bill: the poster, its name and line as one way in, then its own Mark. */
function BillCard({ row }: { row: Dated }) {
  const { item, line } = row;
  return (
    <li className="mn-bill-card">
      <MediaLink item={item} label={`${item.title}, ${line}`} className="mn-bill-open">
        <Poster item={item} />
        <span className="mn-bill-title">{item.title}</span>
        <span className="mn-bill-line">{line}</span>
      </MediaLink>
      {item.kind === 'Series' ? <SeasonDots item={item} /> : null}
      <MarkButton item={item} className="mn-bill-mark" />
    </li>
  );
}

/**
 * Several titles out on the hero's day. Every one is the same size, in the order of their names,
 * with its own Mark. Two or three stand beside the word; more make a row under it, and a row too
 * long for the hero scrolls sideways (the two buttons page it), so nine are no taller than four.
 */
function Bill({ day }: { day: DayGroup }) {
  const n = day.rows.length;
  const track = useRef<HTMLUListElement>(null);
  const [seen, setSeen] = useState({ first: 1, last: n, more: false });
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again when a title leaves the bill
  useEffect(() => {
    const row = track.current;
    if (!row) return;
    const read = () => {
      const box = row.getBoundingClientRect();
      const inside = [...row.children].map((card) => {
        const c = card.getBoundingClientRect();
        return c.left >= box.left - 2 && c.right <= box.right + 2;
      });
      setSeen({
        first: inside.indexOf(true) + 1,
        last: inside.lastIndexOf(true) + 1,
        more: row.scrollWidth > row.clientWidth + 2,
      });
    };
    read();
    row.addEventListener('scroll', read, { passive: true });
    const resized = new ResizeObserver(read);
    resized.observe(row);
    return () => {
      row.removeEventListener('scroll', read);
      resized.disconnect();
    };
  }, [n]);
  const page = (by: number) => {
    const row = track.current;
    row?.scrollBy({ left: by * row.clientWidth * 0.8 });
  };
  const atStart = seen.first <= 1;
  const atEnd = seen.last >= n;
  return (
    <section
      className={`mn-hero mn-hero-bill ${n <= 3 ? `mn-hero-few mn-hero-${n}` : 'mn-hero-many'}`}
      aria-labelledby="mn-tonight"
    >
      <HeroMark />
      <div className="mn-hero-text">
        <p className="mn-kicker">
          <span className="mn-kicker-dot" />
          {outText(day.days, n)}
        </p>
        <h1 id="mn-tonight" className="mn-display mn-display-hero">
          Tonight
        </h1>
        {n <= 3 ? (
          <p className="mn-hero-line">
            {n === 2 ? 'A double bill: ' : 'A triple bill: '}
            {listed(day.rows.map((r) => r.item.title))}.
          </p>
        ) : null}
      </div>
      <div className="mn-bill">
        <ul
          ref={track}
          className={`mn-bill-track ${seen.more && !atStart ? 'mn-more-left' : ''} ${seen.more && !atEnd ? 'mn-more-right' : ''}`}
        >
          {day.rows.map((row) => (
            <BillCard key={row.item.id} row={row} />
          ))}
        </ul>
        {seen.more ? (
          <div className="mn-bill-pager">
            <span aria-hidden="true" className="mn-bill-dots">
              {day.rows.map((row, i) => (
                <i
                  key={row.item.id}
                  className={i + 1 >= seen.first && i < seen.last ? 'mn-bill-dot-on' : ''}
                />
              ))}
            </span>
            <span className="mn-bill-count">
              {seen.first === seen.last ? seen.first : `${seen.first} to ${seen.last}`} of {n}
            </span>
            <button
              type="button"
              aria-label="Earlier titles"
              aria-disabled={atStart}
              className="mn-round mn-round-soft"
              onClick={() => page(-1)}
            >
              <Icon name="left" />
            </button>
            <button
              type="button"
              aria-label="More titles"
              aria-disabled={atEnd}
              className="mn-round mn-round-soft"
              onClick={() => page(1)}
            >
              <Icon name="right" />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Tonight({ day, next }: { day?: DayGroup; next?: Dated }) {
  if (!day)
    return (
      <section className="mn-hero mn-hero-quiet" aria-labelledby="mn-tonight">
        <HeroMark />
        <div className="mn-hero-text">
          <p className="mn-kicker">Nothing new is out</p>
          <h1 id="mn-tonight" className="mn-display mn-display-hero">
            Tonight
          </h1>
          <p className="mn-hero-line">
            {next
              ? `A quiet evening. Next up: ${next.item.title}, ${whenText(next.days).toLowerCase()}.`
              : 'A quiet evening: nothing on your lists has a date yet.'}
          </p>
        </div>
      </section>
    );
  if (day.rows.length > 1) return <Bill day={day} />;
  const { item, days, line } = day.rows[0];
  return (
    <section className="mn-hero mn-hero-one" aria-labelledby="mn-tonight">
      <HeroMark />
      <MediaLink item={item} label={item.title} className="mn-hero-poster">
        <Poster item={item} />
      </MediaLink>
      <div className="mn-hero-text">
        <p className="mn-kicker">
          <span className="mn-kicker-dot" />
          {outText(days, 1)}
        </p>
        <h1 id="mn-tonight" className="mn-display mn-display-hero">
          Tonight
        </h1>
        <MediaLink item={item} className="mn-hero-title" />
        <p className="mn-hero-line">{line}</p>
        {item.kind === 'Series' ? <SeasonDots item={item} words /> : null}
        <div className="mn-hero-actions">
          <MarkButton item={item} look="hero" />
          <MediaLink item={item} label={`Open ${item.title}`} className="mn-btn mn-btn-ghost">
            See details
            <Icon name="right" />
          </MediaLink>
        </div>
      </div>
    </section>
  );
}

/**
 * One day of the Timeline: when, a dot on the line, and one soft card of everything out that day.
 * With several, the dot carries their number. A very long day folds after five.
 */
function Day({ days, rows, out }: { days: number; rows: Dated[]; out: boolean }) {
  const [all, setAll] = useState(false);
  const n = rows.length;
  const shown = all || n <= 6 ? rows : rows.slice(0, 5);
  return (
    <li
      className={`mn-day ${out ? 'mn-day-out' : ''} ${days === 0 ? 'mn-day-today' : ''} ${n > 1 ? 'mn-day-multi' : ''}`}
    >
      <h3 className="mn-day-when">
        {whenText(days)}
        <span>{dayText(days)}</span>
        {n > 1 ? (
          <span className="mn-day-n">
            {n}
            <span className="mn-sr"> titles</span>
          </span>
        ) : null}
      </h3>
      <div className="mn-day-card">
        <ul>
          {shown.map(({ item, line }) => (
            <li key={item.id} className="mn-row">
              <MediaLink item={item} label={item.title} className="mn-row-poster">
                <Poster item={item} />
              </MediaLink>
              <div className="mn-row-text">
                <MediaLink item={item} className="mn-row-title" />
                <p>{line}</p>
              </div>
              {out && item.kind === 'Series' ? <Progress item={item} /> : null}
              {out ? <MarkButton item={item} /> : null}
            </li>
          ))}
        </ul>
        {n > 6 ? (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className="mn-btn mn-btn-ghost mn-btn-small mn-day-all"
          >
            {all ? 'Show fewer' : `Show ${n - 5} more from this day`}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * Days as clusters of posters: one date over everything dated that day, and a rule that runs the
 * width of the cluster. "Later on" and a phone's shelves both use it.
 */
function DayClusters({
  groups,
  label,
  line = false,
}: {
  groups: DayGroup[];
  label: (days: number) => string;
  line?: boolean;
}) {
  return (
    <ul className="mn-clusters">
      {groups.map((g) => (
        <li
          key={g.days}
          className={`mn-cluster ${g.rows.length > 1 ? 'mn-cluster-multi' : ''} ${g.days === 0 ? 'mn-cluster-today' : ''}`}
        >
          <h4 className="mn-cluster-when">
            {label(g.days)}
            {g.rows.length > 1 ? (
              <span className="mn-cluster-n">
                {g.rows.length}
                <span className="mn-sr"> titles</span>
              </span>
            ) : null}
          </h4>
          <ul>
            {g.rows.map((row) => (
              <li key={row.item.id}>
                <MediaLink item={row.item} label={spoken(row)} className="mn-later-item">
                  <Poster item={row.item} />
                  <span className="mn-later-title">{row.item.title}</span>
                  {line ? <span className="mn-later-line">{row.line}</span> : null}
                </MediaLink>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function CatchUp({
  rows,
  all,
  setAll,
}: {
  rows: Dated[];
  all: boolean;
  setAll: (all: boolean) => void;
}) {
  if (!rows.length) return null;
  return (
    <section className="mn-panel mn-catch" aria-labelledby="mn-catch">
      <h2 id="mn-catch" className="mn-h2">
        Catch up <span className="mn-count">{rows.length}</span>
      </h2>
      <p className="mn-panel-note">Out for a while, still waiting for you.</p>
      <ul>
        {rows.slice(0, all ? undefined : 4).map(({ item, line }) => (
          <li key={item.id} className="mn-row mn-row-small">
            <MediaLink item={item} label={item.title} className="mn-row-poster">
              <Poster item={item} />
            </MediaLink>
            <div className="mn-row-text">
              <MediaLink item={item} className="mn-row-title" />
              <p>{line}</p>
            </div>
            <MarkButton item={item} look="round" className="mn-round-soft" />
          </li>
        ))}
      </ul>
      {rows.length > 4 ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="mn-btn mn-btn-soft mn-btn-block"
        >
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </section>
  );
}

const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const yearOf = (m: number) => Math.floor(m / 12);
const nameOf = (m: number, style: 'long' | 'short' = 'long') =>
  new Date(yearOf(m), m % 12, 1).toLocaleDateString('en-US', { month: style });
const inMonth = (rows: Dated[], m: number) =>
  byDay(rows.filter((r) => monthOf(dateIn(r.days)) === m).sort((a, b) => a.days - b.days));

function DatedPoster({ row }: { row: Dated }) {
  return (
    <MediaLink item={row.item} label={spoken(row)} className="mn-dated">
      <span className="mn-dated-art">
        <Poster item={row.item} />
        <span className={`mn-dated-day ${row.days === 0 ? 'mn-dated-today' : ''}`}>
          {dateIn(row.days).getDate()}
        </span>
      </span>
      <span className="mn-dated-title">{row.item.title}</span>
    </MediaLink>
  );
}

/**
 * A day with several titles on the year line: one day badge with their number, the posters as a
 * deck (each shows a strip, the last one whole) and every name under it. The names are the way in
 * by keyboard; pointing at a name or a poster brings that poster to the front.
 */
function DayDeck({ day }: { day: DayGroup }) {
  const { go } = useNav();
  const [front, setFront] = useState<number | null>(null);
  const n = day.rows.length;
  const step = Math.round(Math.max(24, Math.min(56, 176 / (n - 1))));
  return (
    <fieldset className="mn-deck" style={{ '--step': `${step}px` } as CSSProperties}>
      <legend className="mn-sr">
        {spokenDay(day.days)}, {titles(n)}
      </legend>
      <span className={`mn-dated-day ${day.days === 0 ? 'mn-dated-today' : ''}`}>
        {dateIn(day.days).getDate()}
      </span>
      <span aria-hidden="true" className="mn-deck-n">
        ×{n}
      </span>
      <div aria-hidden="true" className="mn-deck-art">
        {day.rows.map(({ item }, i) => (
          <button
            key={item.id}
            type="button"
            tabIndex={-1}
            title={item.title}
            className={front === i ? 'mn-deck-front' : ''}
            onPointerEnter={() => setFront(i)}
            onPointerLeave={() => setFront(null)}
            onClick={() => go('media', { id: item.id })}
          >
            <Poster item={item} />
          </button>
        ))}
      </div>
      <ul className="mn-deck-names">
        {day.rows.map((row, i) => (
          <li key={row.item.id}>
            <button
              type="button"
              aria-label={spoken(row)}
              className={front === i ? 'mn-deck-named' : ''}
              onFocus={() => setFront(i)}
              onBlur={() => setFront(null)}
              onPointerEnter={() => setFront(i)}
              onPointerLeave={() => setFront(null)}
              onClick={() => go('media', { id: row.item.id })}
            >
              {row.item.title}
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/** A desktop's month view: the year on one line, a lane per month, posters with their day. */
function YearLine({ rows }: { rows: Dated[] }) {
  const thisMonth = monthOf(new Date());
  const [from, setFrom] = useState(thisMonth - 1);
  const months = Array.from({ length: 12 }, (_, i) => from + i);
  return (
    <div className="mn-year">
      <div className="mn-year-head">
        <h2 className="mn-h2">
          {nameOf(from, 'short')} {yearOf(from)} to {nameOf(from + 11, 'short')} {yearOf(from + 11)}
        </h2>
        {from === thisMonth - 1 ? null : (
          <button
            type="button"
            className="mn-btn mn-btn-ghost"
            onClick={() => setFrom(thisMonth - 1)}
          >
            Back to today
          </button>
        )}
        <button
          type="button"
          aria-label="Six months back"
          className="mn-round mn-round-soft"
          onClick={() => setFrom(from - 6)}
        >
          <Icon name="left" />
        </button>
        <button
          type="button"
          aria-label="Six months on"
          className="mn-round mn-round-soft"
          onClick={() => setFrom(from + 6)}
        >
          <Icon name="right" />
        </button>
      </div>
      <ol className="mn-lanes">
        {months.map((m) => {
          const found = inMonth(rows, m);
          return (
            <li
              key={m}
              className={`mn-lane ${m === thisMonth ? 'mn-lane-now' : ''} ${found.length ? '' : 'mn-lane-empty'}`}
            >
              <h3>
                {nameOf(m, 'short')}
                {m === from || m % 12 === 0 ? <span>{yearOf(m)}</span> : null}
              </h3>
              {found.map((day) =>
                day.rows.length > 1 ? (
                  <DayDeck key={day.days} day={day} />
                ) : (
                  <DatedPoster key={day.days} row={day.rows[0]} />
                ),
              )}
              {found.length ? null : <span className="mn-sr">Nothing</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A phone's month view: one shelf per month that has something, its days as clusters. */
function Shelves({ rows }: { rows: Dated[] }) {
  const thisMonth = monthOf(new Date());
  const [past, setPast] = useState(false);
  const months = [...new Set(rows.map((r) => monthOf(dateIn(r.days))))].sort((a, b) => a - b);
  const earlier = months.filter((m) => m < thisMonth);
  const shown = past ? months : months.filter((m) => m >= thisMonth);
  return (
    <div className="mn-shelves">
      {earlier.length ? (
        <button
          type="button"
          aria-expanded={past}
          onClick={() => setPast(!past)}
          className="mn-btn mn-btn-soft"
        >
          {past
            ? 'Hide earlier months'
            : `Show ${earlier.length} earlier month${earlier.length > 1 ? 's' : ''}`}
        </button>
      ) : null}
      {shown.map((m) => (
        <section key={m} className={`mn-shelf ${m === thisMonth ? 'mn-shelf-now' : ''}`}>
          <h2 className="mn-display mn-display-shelf">
            {nameOf(m)} <span>{yearOf(m)}</span>
          </h2>
          <DayClusters groups={inMonth(rows, m)} label={weekDay} line />
        </section>
      ))}
    </div>
  );
}

/** Home with no entry at all: Trending, and a line inviting the person to add something. */
function Welcome() {
  const { go } = useNav();
  const trending = searchTitles(useItems(), '');
  return (
    <>
      <section className="mn-hero mn-hero-quiet" aria-labelledby="mn-welcome">
        <HeroMark />
        <div className="mn-hero-text">
          <p className="mn-kicker">Your lists are empty</p>
          <h1 id="mn-welcome" className="mn-display mn-display-hero">
            What's on?
          </h1>
          <p className="mn-hero-line">
            Add what you're watching, and this page fills with what's next.
          </p>
          <div className="mn-hero-actions">
            <button
              type="button"
              className="mn-btn mn-btn-primary mn-btn-lg"
              onClick={() => go('search')}
            >
              <Icon name="search" />
              Find a movie or series
            </button>
          </div>
        </div>
      </section>
      <section className="mn-section" aria-labelledby="mn-trending">
        <h2 id="mn-trending" className="mn-h2">
          Trending this week
        </h2>
        <ul className="mn-grid mn-grid-trending">
          {trending.map((item: Item) => (
            <PosterCard key={item.id} item={item} note={`${item.kind} · ${item.year}`} />
          ))}
        </ul>
      </section>
    </>
  );
}

export function Home() {
  const { catchUp, timeline, dated, isEmpty } = useDays();
  const { q } = useNav();
  const [allCatchUp, setAllCatchUp] = useState(false);
  const side = useStickyTop<HTMLElement>();
  if (isEmpty) return <Welcome />;
  if (q.view === 'month')
    return (
      <>
        <div className="mn-head">
          <h1 className="mn-display">Month by month</h1>
          <ViewSwitch />
        </div>
        <YearLine rows={dated} />
        <Shelves rows={dated} />
      </>
    );
  // The hero takes a whole day, the latest one with something out; the days before it follow.
  const [tonight, ...earlier] = byDay(timeline.filter((d) => d.days <= 0).reverse());
  const coming = timeline.filter((d) => d.days > 0);
  const later = byDay(coming.filter((d) => d.days > 14));
  const laterCount = later.reduce((sum, g) => sum + g.rows.length, 0);
  return (
    <>
      <div className="mn-head mn-head-quiet">
        <p className="mn-today">{longDay(0)}</p>
        <ViewSwitch />
      </div>
      <div className="mn-home">
        <div className="mn-home-main">
          <div className="mn-stage">
            <Tonight day={tonight} next={coming[0]} />
          </div>
          {earlier.length ? (
            <section className="mn-section" aria-labelledby="mn-out">
              <h2 id="mn-out" className="mn-h2">
                Also out now{' '}
                <span className="mn-count">
                  {earlier.reduce((sum, g) => sum + g.rows.length, 0)}
                </span>
              </h2>
              <ol className="mn-days">
                {earlier.map((g) => (
                  <Day key={g.days} days={g.days} rows={g.rows} out />
                ))}
              </ol>
            </section>
          ) : null}
          <section className="mn-section" aria-labelledby="mn-coming">
            <h2 id="mn-coming" className="mn-h2">
              Coming up <span className="mn-count">{coming.length}</span>
            </h2>
            {coming.length ? null : (
              <p className="mn-empty">Nothing on your lists has a date ahead.</p>
            )}
            <ol className="mn-days mn-days-soon">
              {byDay(coming.filter((d) => d.days <= 14)).map((g) => (
                <Day key={g.days} days={g.days} rows={g.rows} out={false} />
              ))}
              {later.length ? (
                <li className="mn-day mn-day-later">
                  <h3 className="mn-day-when">
                    Later on
                    <span>{laterCount} more</span>
                  </h3>
                  <DayClusters groups={later} label={shortDate} />
                </li>
              ) : null}
            </ol>
          </section>
        </div>
        <aside className={`mn-home-side ${allCatchUp ? '' : 'mn-home-side-short'}`} {...side}>
          <CatchUp rows={catchUp} all={allCatchUp} setAll={setAllCatchUp} />
        </aside>
      </div>
    </>
  );
}
