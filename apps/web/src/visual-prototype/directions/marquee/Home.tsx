// PROTOTYPE, throwaway: B "Marquee". Home: what is out now plays on the lit screen, what is coming
// hangs from a line of bulbs, Catch-up waits in the aisle.
import { useState } from 'react';

import {
  type Dated,
  dateIn,
  Mark,
  searchTitles,
  useHome,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import { Heading, Icon, MarkButton, MediaLink, Poster, Progress, Switch, WallCard } from './parts';

const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const thisMonth = monthOf(new Date());
const yearOf = (m: number) => Math.floor(m / 12);
const nameOf = (m: number, style: 'long' | 'short' = 'long') =>
  new Date(yearOf(m), m % 12, 1).toLocaleDateString('en-US', { month: style });
const inMonth = (rows: Dated[], m: number) =>
  rows.filter((r) => monthOf(dateIn(r.days)) === m).sort((a, b) => a.days - b.days);
const dayOf = (r: Dated) => dateIn(r.days).getDate();
const spoken = (r: Dated) =>
  dateIn(r.days).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

function Head() {
  const { q, set } = useNav();
  return (
    <div className="mq-pagehead">
      <div>
        <p className="mq-label mq-pagehead-date">
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </p>
        <h1 className="mq-title">Timeline</h1>
      </div>
      <Switch
        label="Timeline as"
        options={{ list: 'List', month: 'Month' }}
        value={q.view === 'month' ? 'month' : 'list'}
        pick={(view) => set({ view })}
      />
    </div>
  );
}

/** "Today", "3 days ago": raspberry, the colour of what is out now. */
function Since({ days }: { days: number }) {
  return (
    <p className="mq-label mq-since">
      <span className="mq-since-bulb" aria-hidden="true" />
      {whenText(days)}
    </p>
  );
}

function OutNow({ out }: { out: Dated[] }) {
  const [feature, ...rest] = out;
  return (
    <section className="mq-night mq-hero mq-now" aria-labelledby="mq-out-now">
      {feature?.item.poster ? (
        <img className="mq-hero-bg" src={feature.item.poster} alt="" />
      ) : null}
      <div className="mq-wrap">
        <Head />
        <Heading id="mq-out-now" count={out.length || undefined}>
          Out now
        </Heading>
        {feature ? (
          <div className="mq-now-grid">
            <article className="mq-feature">
              <MediaLink item={feature.item} hidden className="mq-feature-art">
                <Poster item={feature.item} glow />
              </MediaLink>
              <div className="mq-feature-body">
                <Since days={feature.days} />
                <h3 className="mq-feature-title">
                  <MediaLink item={feature.item} />
                </h3>
                <p className="mq-feature-line">{feature.line}</p>
                <p className="mq-feature-overview">{feature.item.overview}</p>
                <div className="mq-feature-actions">
                  <MarkButton item={feature.item} />
                  <Progress item={feature.item} />
                </div>
              </div>
            </article>
            {rest.length ? (
              <ul className="mq-now-rest">
                {rest.map((d) => (
                  <li key={d.item.id} className="mq-also">
                    <Since days={d.days} />
                    <div className="mq-card-art">
                      <MediaLink item={d.item} label={d.item.title} className="mq-card-poster">
                        <Poster item={d.item} glow />
                      </MediaLink>
                      {d.item.kind === 'Series' ? (
                        <span className="mq-card-progress">
                          <Progress item={d.item} />
                        </span>
                      ) : null}
                    </div>
                    <MediaLink item={d.item} hidden className="mq-card-title" />
                    <p className="mq-card-line">{d.line}</p>
                    <MarkButton item={d.item} look="ghost" />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <p className="mq-quiet">Nothing new right now.</p>
        )}
      </div>
    </section>
  );
}

function ComingUp({ next }: { next: Dated[] }) {
  const year = new Date().getFullYear();
  return (
    <section className="mq-coming" aria-labelledby="mq-coming-up">
      <Heading id="mq-coming-up">Coming up</Heading>
      {next.length ? (
        <ol className="mq-soon-row">
          {next.map((d) => {
            const date = dateIn(d.days);
            return (
              <li key={d.item.id} className={`mq-soon ${d.days <= 7 ? 'mq-soon-near' : ''}`}>
                <p className="mq-soon-date">
                  <span className="mq-soon-day">{date.getDate()}</span>
                  <span className="mq-label">
                    {date.toLocaleDateString('en-US', { month: 'short' })}
                    {date.getFullYear() === year ? '' : ` ${date.getFullYear()}`}
                  </span>
                </p>
                <p className="mq-soon-when">{whenText(d.days)}</p>
                <MediaLink item={d.item} label={d.item.title} className="mq-card-poster">
                  <Poster item={d.item} />
                </MediaLink>
                <MediaLink item={d.item} hidden className="mq-card-title" />
                <p className="mq-card-line">{d.line}</p>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mq-quiet">Nothing dated on your lists.</p>
      )}
    </section>
  );
}

function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <aside className="mq-catchup" aria-labelledby="mq-catch-up">
      <Heading id="mq-catch-up" count={rows.length}>
        Catch up
      </Heading>
      <ul>
        {rows.slice(0, all ? undefined : 4).map((d) => (
          <li key={d.item.id} className="mq-catchup-row">
            <MediaLink item={d.item} className="mq-catchup-link">
              <span className="mq-catchup-poster">
                <Poster item={d.item} />
              </span>
              <span className="mq-catchup-text">
                <span className="mq-catchup-title">{d.item.title}</span>
                <span className="mq-catchup-line">{d.line}</span>
              </span>
            </MediaLink>
            <MarkButton item={d.item} look="bulb-ghost" />
          </li>
        ))}
      </ul>
      {rows.length > 4 ? (
        <button type="button" onClick={() => setAll(!all)} className="mq-textbutton">
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </aside>
  );
}

/** The day, set on the poster's corner like a lamp. */
function Day({ row }: { row: Dated }) {
  return <span className={`mq-day ${row.days === 0 ? 'mq-day-today' : ''}`}>{dayOf(row)}</span>;
}

/** A desktop: the year hung on a line of bulbs, a column per month, posters under its name. */
function YearLine({ rows }: { rows: Dated[] }) {
  const [from, setFrom] = useState(thisMonth - 1);
  const months = Array.from({ length: 12 }, (_, i) => from + i);
  return (
    <div className="mq-year mq-only-wide">
      <div className="mq-year-head">
        <p className="mq-year-range">
          {nameOf(from, 'short')} {yearOf(from)} to {nameOf(from + 11, 'short')} {yearOf(from + 11)}
        </p>
        <button
          type="button"
          aria-label="Six months back"
          className="mq-lamp"
          onClick={() => setFrom(from - 6)}
        >
          <Icon name="left" />
        </button>
        <button
          type="button"
          aria-label="Six months on"
          className="mq-lamp"
          onClick={() => setFrom(from + 6)}
        >
          <Icon name="right" />
        </button>
      </div>
      <ol className="mq-year-line">
        {months.map((m) => {
          const found = inMonth(rows, m);
          return (
            <li
              key={m}
              className={`mq-year-month ${m === thisMonth ? 'mq-year-now' : found.length ? '' : 'mq-year-empty'}`}
            >
              <h2>
                {nameOf(m, 'short')}
                {m === from || m % 12 === 0 ? <span>{yearOf(m)}</span> : null}
              </h2>
              {found.map((r) => (
                <MediaLink key={r.item.id} item={r.item} className="mq-year-item">
                  <span className="mq-year-art">
                    <Poster item={r.item} />
                    <Day row={r} />
                  </span>
                  <span className="mq-year-title">{r.item.title}</span>
                  <span className="mq-sr">
                    , {r.line}, {spoken(r)}
                  </span>
                </MediaLink>
              ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A phone: one shelf per month that has something. */
function Shelves({ rows }: { rows: Dated[] }) {
  const [past, setPast] = useState(false);
  const months = [...new Set(rows.map((r) => monthOf(dateIn(r.days))))].sort((a, b) => a - b);
  const earlier = months.filter((m) => m < thisMonth);
  const shown = past ? months : months.filter((m) => m >= thisMonth);
  return (
    <div className="mq-shelves mq-only-narrow">
      {earlier.length ? (
        <button
          type="button"
          aria-expanded={past}
          onClick={() => setPast(!past)}
          className="mq-btn"
        >
          {past
            ? 'Hide earlier months'
            : `Show ${earlier.length} earlier month${earlier.length > 1 ? 's' : ''}`}
        </button>
      ) : null}
      {shown.map((m) => (
        <section key={m} className={`mq-shelf ${m === thisMonth ? 'mq-shelf-now' : ''}`}>
          <h2>
            <span>{nameOf(m)}</span> <span>{yearOf(m)}</span>
          </h2>
          <ul>
            {inMonth(rows, m).map((r) => (
              <li key={r.item.id}>
                <MediaLink item={r.item} className="mq-year-item">
                  <span className="mq-year-art">
                    <Poster item={r.item} />
                    <Day row={r} />
                  </span>
                  <span className="mq-year-title">{r.item.title}</span>
                  <span className="mq-year-sub">{r.line}</span>
                </MediaLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Nobody has added anything yet: this week's Trending, under one line of invitation. */
function Welcome() {
  const trending = searchTitles(useItems(), '');
  return (
    <section className="mq-night mq-hero mq-welcome">
      <Mark className="mq-welcome-mark" />
      <div className="mq-wrap">
        <p className="mq-label mq-pagehead-date">Your lists are empty</p>
        <h1 className="mq-title">Trending this week</h1>
        <p className="mq-lede">Add what you're watching, and this page fills with what's next.</p>
        <ol className="mq-wall mq-wall-trend">
          {trending.map((i, n) => (
            <WallCard key={i.id} item={i} rank={n + 1} line={`${i.kind} · ${i.year}`} />
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Home() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q } = useNav();
  if (isEmpty) return <Welcome />;
  if (q.view === 'month')
    return (
      <div className="mq-wrap mq-month">
        <Head />
        <YearLine rows={dated} />
        <Shelves rows={dated} />
      </div>
    );
  return (
    <>
      <OutNow out={timeline.filter((d) => d.days <= 0).reverse()} />
      <div className="mq-wrap mq-home-lower">
        <ComingUp next={timeline.filter((d) => d.days > 0)} />
        <CatchUp rows={catchUp} />
      </div>
    </>
  );
}
