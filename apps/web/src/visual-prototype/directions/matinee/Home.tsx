// PROTOTYPE, throwaway: Matinee's Home. "Tonight" is the hero, then the Timeline day by day on a
// dotted line, Catch-up in a card at the side. As a month: the year line, or shelves on a phone.
import { useState } from 'react';

import {
  type Dated,
  dateIn,
  type Item,
  searchTitles,
  spiral,
  useHome,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import { Icon, MarkButton, MediaLink, Poster, PosterCard, Progress, Switch } from './parts';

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

function byDay(rows: Dated[]) {
  const groups: { days: number; rows: Dated[] }[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && last.days === row.days) last.rows.push(row);
    else groups.push({ days: row.days, rows: [row] });
  }
  return groups;
}

/** The logo's spiral, as light behind the hero. */
export function Spiral({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${spiral.width} ${spiral.height}`}
      className={className}
      fill="currentColor"
    >
      {spiral.dots.map((d) => (
        <circle key={`${d.arm}-${d.step}`} cx={d.cx} cy={d.cy} r={d.r} />
      ))}
    </svg>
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

function Tonight({ first, next }: { first?: Dated; next?: Dated }) {
  if (!first)
    return (
      <section className="mn-hero mn-hero-quiet" aria-labelledby="mn-tonight">
        <Spiral className="mn-hero-spiral" />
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
  const { item, days, line } = first;
  return (
    <section className="mn-hero" aria-labelledby="mn-tonight">
      <Spiral className="mn-hero-spiral" />
      <MediaLink item={item} label={item.title} className="mn-hero-poster">
        <Poster item={item} />
      </MediaLink>
      <div className="mn-hero-text">
        <p className="mn-kicker">
          <span className="mn-kicker-dot" />
          {days === 0 ? 'Out today' : `Out ${whenText(days).toLowerCase()}`}
        </p>
        <h1 id="mn-tonight" className="mn-display mn-display-hero">
          Tonight
        </h1>
        <MediaLink item={item} className="mn-hero-title" />
        <p className="mn-hero-line">{line}</p>
        {item.kind === 'Series' ? <Progress item={item} words /> : null}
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

/** One day of the Timeline: when, a dot on the line, and a soft card of what is out that day. */
function Day({ days, rows, out }: { days: number; rows: Dated[]; out: boolean }) {
  return (
    <li className={`mn-day ${out ? 'mn-day-out' : ''} ${days === 0 ? 'mn-day-today' : ''}`}>
      <h3 className="mn-day-when">
        {whenText(days)}
        <span>{dayText(days)}</span>
      </h3>
      <ul className="mn-day-card">
        {rows.map(({ item, line }) => (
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
    </li>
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
  rows.filter((r) => monthOf(dateIn(r.days)) === m).sort((a, b) => a.days - b.days);
const spoken = (r: Dated) =>
  `${r.item.title}, ${dateIn(r.days).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`;

function DatedPoster({ row, line = false }: { row: Dated; line?: boolean }) {
  return (
    <MediaLink item={row.item} label={spoken(row)} className="mn-dated">
      <span className="mn-dated-art">
        <Poster item={row.item} />
        <span className={`mn-dated-day ${row.days === 0 ? 'mn-dated-today' : ''}`}>
          {dateIn(row.days).getDate()}
        </span>
      </span>
      <span className="mn-dated-title">{row.item.title}</span>
      {line ? <span className="mn-dated-line">{row.line}</span> : null}
    </MediaLink>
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
              {found.map((r) => (
                <DatedPoster key={r.item.id} row={r} />
              ))}
              {found.length ? null : <span className="mn-sr">Nothing</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A phone's month view: one shelf per month that has something. */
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
          <ul>
            {inMonth(rows, m).map((r) => (
              <li key={r.item.id}>
                <DatedPoster row={r} line />
              </li>
            ))}
          </ul>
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
        <Spiral className="mn-hero-spiral" />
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
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q } = useNav();
  const [allCatchUp, setAllCatchUp] = useState(false);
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
  const out = timeline.filter((d) => d.days <= 0).reverse();
  const [first, ...alsoOut] = out;
  const coming = timeline.filter((d) => d.days > 0);
  const soon = coming.filter((d) => d.days <= 14);
  const later = coming.filter((d) => d.days > 14);
  return (
    <>
      <div className="mn-head mn-head-quiet">
        <p className="mn-today">{longDay(0)}</p>
        <ViewSwitch />
      </div>
      <div className="mn-home">
        <div className="mn-home-main">
          <Tonight first={first} next={coming[0]} />
          {alsoOut.length ? (
            <section className="mn-section" aria-labelledby="mn-out">
              <h2 id="mn-out" className="mn-h2">
                Out now <span className="mn-count">{out.length}</span>
              </h2>
              <ol className="mn-days">
                {byDay(alsoOut).map((g) => (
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
              {byDay(soon).map((g) => (
                <Day key={g.days} days={g.days} rows={g.rows} out={false} />
              ))}
              {later.length ? (
                <li className="mn-day mn-day-later">
                  <h3 className="mn-day-when">
                    Later on
                    <span>{later.length} more</span>
                  </h3>
                  <ul className="mn-later">
                    {later.map((row) => (
                      <li key={row.item.id}>
                        <MediaLink
                          item={row.item}
                          label={`${row.item.title}, ${shortDate(row.days)}`}
                          className="mn-later-item"
                        >
                          <Poster item={row.item} />
                          <span className="mn-later-date">{shortDate(row.days)}</span>
                          <span className="mn-later-title">{row.item.title}</span>
                        </MediaLink>
                      </li>
                    ))}
                  </ul>
                </li>
              ) : null}
            </ol>
          </section>
        </div>
        <aside className={`mn-home-side ${allCatchUp ? '' : 'mn-home-side-short'}`}>
          <CatchUp rows={catchUp} all={allCatchUp} setAll={setAllCatchUp} />
        </aside>
      </div>
    </>
  );
}
