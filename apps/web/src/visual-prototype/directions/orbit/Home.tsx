// PROTOTYPE, throwaway: Orbit's Home. "Next up" is the logo itself: its fading arm carries the next
// dated things as posters, the nearest one largest; the raspberry arm is what waits behind.
import { useState } from 'react';

import {
  type Dated,
  dateIn,
  Mark,
  searchTitles,
  spiral,
  useHome,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import {
  Count,
  fade,
  Heading,
  Icon,
  MarkButton,
  MediaLink,
  Poster,
  ProgressDots,
  StatusSelect,
  Switch,
  vars,
} from './parts';

const centre = { x: spiral.width / 2, y: spiral.height / 2 };
const fading = spiral.dots.filter((d) => d.arm === 0);
const raspberry = spiral.dots.filter((d) => d.arm === 1);
/** How many of the fading arm's dots carry a poster; the next one counts the rest. */
const posters = 6;

/** Where a dot sits, in the logo's own units, and which way is "outward" for its date. */
function place(d: (typeof spiral.dots)[number]) {
  const [dx, dy] = [d.cx - centre.x, d.cy - centre.y];
  const far = Math.hypot(dx, dy);
  return vars({
    '--x': d.cx - d.r,
    '--y': d.cy - d.r,
    '--d': d.r * 2,
    '--ox': +(dx / far).toFixed(3),
    '--oy': +(dy / far).toFixed(3),
    '--c': fade(d.step / 7),
    '--i': d.step,
  });
}

const monthDay = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
/** A date short enough to sit on a dot. The nearest dots are the largest, so they get the words. */
const dotDate = (days: number) =>
  days <= 1 ? whenText(days) : days < 7 ? `In ${days} days` : monthDay(days);

const jump = (id: string) => {
  const target = document.getElementById(id);
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  target?.focus({ preventScroll: true });
};

function TimelineSwitch() {
  const { q, set } = useNav();
  return (
    <Switch
      label="Timeline as"
      options={{ list: { name: 'List', icon: 'list' }, month: { name: 'Month', icon: 'month' } }}
      value={q.view === 'month' ? 'month' : 'list'}
      pick={(view) => set({ view })}
    />
  );
}

/** The hero: the mark on its aubergine ground, with posters for dots. */
function NextUp({ ahead, behind }: { ahead: Dated[]; behind: number }) {
  const shown = ahead.slice(0, posters);
  const rest = ahead.length - shown.length;
  const [first] = shown;
  return (
    <section className="o-hero o-night" aria-labelledby="o-next-up">
      <div className="o-arm">
        <ol className="o-arm__list">
          {shown.map((d, n) => (
            <li
              key={d.item.id}
              className={`o-arm__dot o-arm__dot--poster ${n === 0 ? 'is-first' : ''}`}
              style={place(fading[n])}
            >
              <MediaLink
                item={d.item}
                label={`${d.item.title}, ${d.line}, ${whenText(d.days)}`}
                className="o-arm__link"
              >
                <Poster item={d.item} round />
              </MediaLink>
              <span aria-hidden="true" className="o-arm__when">
                {dotDate(d.days)}
              </span>
            </li>
          ))}
        </ol>
        {fading.slice(shown.length).map((d, n) =>
          n === 0 && rest > 0 ? (
            <button
              key={d.step}
              type="button"
              className="o-arm__dot o-arm__dot--more"
              style={place(d)}
              onClick={() => jump('o-coming-up')}
              aria-label={`${rest} more coming up`}
            >
              +{rest}
            </button>
          ) : (
            <span
              key={d.step}
              aria-hidden="true"
              className="o-arm__dot o-arm__dot--plain"
              style={place(d)}
            />
          ),
        )}
        {raspberry.map((d) =>
          d.step === 0 && behind > 0 ? (
            <button
              key={d.step}
              type="button"
              className="o-arm__dot o-arm__dot--behind"
              style={place(d)}
              onClick={() => jump('o-catch-up')}
            >
              <b>{behind}</b>
              <span>to catch up</span>
            </button>
          ) : (
            <span
              key={d.step}
              aria-hidden="true"
              className="o-arm__dot o-arm__dot--raspberry"
              style={place(d)}
            />
          ),
        )}
      </div>
      <div className="o-hero__text">
        <div className="o-hero__switch">
          <TimelineSwitch />
        </div>
        <h1 id="o-next-up" className="o-accent o-hero__eyebrow">
          Next up
        </h1>
        {first ? (
          <>
            <p className="o-hero__when">
              <span className="o-chip o-chip--fade o-bright" style={vars({ '--c': fade(0) })}>
                {whenText(first.days)}
              </span>
              {first.days > 1 ? <span>{monthDay(first.days)}</span> : null}
            </p>
            <MediaLink item={first.item} className="o-hero__title" />
            <p className="o-hero__line">{first.line}</p>
            <div className="o-hero__actions">
              <MarkButton item={first.item} as="pop" />
              {first.item.kind === 'Series' ? <ProgressDots item={first.item} /> : null}
            </div>
          </>
        ) : (
          <p className="o-hero__line">
            Nothing on your lists has a date ahead. What is out already is below.
          </p>
        )}
      </div>
    </section>
  );
}

function OutNow({ rows }: { rows: Dated[] }) {
  return (
    <section>
      <Heading count={rows.length} tone="mid">
        Out now
      </Heading>
      {rows.length ? (
        <ul className="o-out">
          {rows.map((d) => (
            <li key={d.item.id} className="o-card o-out__card">
              <MediaLink item={d.item} label={d.item.title} className="o-out__poster">
                <Poster item={d.item} />
              </MediaLink>
              <div className="o-out__text">
                <span
                  className="o-chip o-chip--fade o-bright"
                  style={vars({ '--c': fade(Math.min(1, -d.days / 14)) })}
                >
                  {whenText(d.days)}
                </span>
                <MediaLink item={d.item} className="o-out__title" />
                <p className="o-out__line">{d.line}</p>
                <div className="o-out__foot">
                  <MarkButton item={d.item} />
                  {d.item.kind === 'Series' ? <ProgressDots item={d.item} /> : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="o-quiet">Nothing new right now.</p>
      )}
    </section>
  );
}

function ComingUp({ rows }: { rows: Dated[] }) {
  return (
    <section>
      <Heading count={rows.length} id="o-coming-up">
        Coming up
      </Heading>
      {rows.length ? null : <p className="o-quiet">Nothing with a date ahead yet.</p>}
      <ol className="o-coming">
        {rows.map((d) => {
          const date = dateIn(d.days);
          return (
            <li key={d.item.id}>
              <MediaLink item={d.item} className="o-row o-coming__row">
                <span className="o-bead">
                  <b>{date.getDate()}</b>
                  {date.toLocaleDateString('en-US', { month: 'short' })}
                </span>
                <Poster item={d.item} round className="o-row__poster" />
                <span className="o-row__text">
                  <span className="o-row__title">{d.item.title}</span>
                  <span className="o-row__sub">{d.line}</span>
                </span>
                <span className="o-coming__when">{whenText(d.days)}</span>
              </MediaLink>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <aside className="o-card o-catch" aria-labelledby="o-catch-up">
      <Heading count={rows.length} tone="raspberry" id="o-catch-up">
        Catch up
      </Heading>
      <p className="o-quiet">Out for a while, still waiting for you.</p>
      <ul>
        {rows.slice(0, all ? undefined : 4).map((d) => (
          <li key={d.item.id} className="o-catch__row">
            <MediaLink item={d.item} className="o-row__main">
              <Poster item={d.item} round className="o-row__poster" />
              <span className="o-row__text">
                <span className="o-row__title">{d.item.title}</span>
                <span className="o-row__sub">{d.line}</span>
              </span>
            </MediaLink>
            <MarkButton item={d.item} as="round" />
          </li>
        ))}
      </ul>
      {rows.length > 4 ? (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="o-btn">
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </aside>
  );
}

const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const thisMonth = monthOf(new Date());
const nameOf = (m: number, style: 'long' | 'short' = 'long') =>
  new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('en-US', { month: style });
const yearOf = (m: number) => Math.floor(m / 12);
const inMonth = (rows: Dated[], m: number) =>
  rows.filter((r) => monthOf(dateIn(r.days)) === m).sort((a, b) => a.days - b.days);

/** A poster with its day in a dot on the corner. */
function DayPoster({ row }: { row: Dated }) {
  return (
    <MediaLink
      item={row.item}
      label={`${row.item.title}, ${row.line}, ${dateIn(row.days).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`}
      className="o-day"
    >
      <span className="o-day__frame">
        <Poster item={row.item} />
        <span className={`o-day__dot ${row.days === 0 ? 'is-today' : ''}`}>
          {dateIn(row.days).getDate()}
        </span>
      </span>
      <span className="o-day__title">{row.item.title}</span>
      <span className="o-day__line">{row.line}</span>
    </MediaLink>
  );
}

/** A desktop's year: twelve beads on a dotted line, each month's posters hanging under its bead. */
function YearLine({ rows }: { rows: Dated[] }) {
  const [from, setFrom] = useState(thisMonth - 1);
  const months = Array.from({ length: 12 }, (_, i) => from + i);
  return (
    <div className="o-year">
      <div className="o-year__bar">
        <p className="o-accent o-year__range">
          {nameOf(from, 'short')} {yearOf(from)} to {nameOf(from + 11, 'short')} {yearOf(from + 11)}
        </p>
        <button
          type="button"
          aria-label="Six months back"
          className="o-round"
          onClick={() => setFrom(from - 6)}
        >
          <Icon name="left" />
        </button>
        <button
          type="button"
          aria-label="Six months on"
          className="o-round"
          onClick={() => setFrom(from + 6)}
        >
          <Icon name="right" />
        </button>
      </div>
      <ol className="o-year__line">
        {months.map((m) => {
          const found = inMonth(rows, m);
          return (
            <li key={m}>
              <h2
                className={`o-year__bead ${m === thisMonth ? 'is-now' : found.length ? 'is-full' : ''}`}
              >
                {nameOf(m, 'short')}
                {m === from || m % 12 === 0 ? <small>{yearOf(m)}</small> : null}
              </h2>
              {found.map((r) => (
                <DayPoster key={r.item.id} row={r} />
              ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A phone's months: one shelf per month that has something. */
function Shelves({ rows }: { rows: Dated[] }) {
  const [past, setPast] = useState(false);
  const months = [...new Set(rows.map((r) => monthOf(dateIn(r.days))))].sort((a, b) => a - b);
  const earlier = months.filter((m) => m < thisMonth);
  return (
    <div className="o-shelves">
      {earlier.length ? (
        <button type="button" aria-expanded={past} onClick={() => setPast(!past)} className="o-btn">
          {past ? 'Hide earlier months' : `Show ${earlier.length} earlier months`}
        </button>
      ) : null}
      {(past ? months : months.filter((m) => m >= thisMonth)).map((m) => (
        <section key={m} className="o-shelf">
          <h2 className={m === thisMonth ? 'is-now' : ''}>
            {nameOf(m)} <small>{yearOf(m)}</small>
          </h2>
          <div className="o-shelf__grid">
            {inMonth(rows, m).map((r) => (
              <DayPoster key={r.item.id} row={r} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Nobody's lists yet: the mark as it is, an invitation, and this week's Trending. */
function EmptyHome() {
  const trending = searchTitles(useItems(), '');
  return (
    <>
      <section className="o-hero o-hero--empty o-night">
        <Mark className="o-hero__mark" />
        <div className="o-hero__text">
          <p className="o-accent o-hero__eyebrow">Nothing in orbit yet</p>
          <h1 className="o-hero__title">Trending this week</h1>
          <p className="o-hero__line">
            Add what you're watching, and this page fills with what's next.
          </p>
        </div>
      </section>
      <ol className="o-trend">
        {trending.map((item, n) => (
          <li key={item.id} className="o-tile">
            <MediaLink item={item} label={item.title} className="o-tile__poster">
              <Poster item={item} />
              <span
                aria-hidden="true"
                className="o-tile__rank o-bright"
                style={vars({ '--c': fade(n / (trending.length - 1)) })}
              >
                {n + 1}
              </span>
            </MediaLink>
            <MediaLink item={item} className="o-tile__title" />
            <p className="o-tile__sub">
              {item.kind} · {item.year}
            </p>
            <StatusSelect item={item} wide add="Add to my lists" />
          </li>
        ))}
      </ol>
    </>
  );
}

export function Home() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q } = useNav();
  if (isEmpty) return <EmptyHome />;
  if (q.view === 'month')
    return (
      <>
        <div className="o-pagehead">
          <h1 className="o-h1">
            Timeline <Count>{dated.length}</Count>
          </h1>
          <TimelineSwitch />
        </div>
        <YearLine rows={dated} />
        <Shelves rows={dated} />
      </>
    );
  return (
    <>
      <NextUp ahead={timeline.filter((d) => d.days >= 0)} behind={catchUp.length} />
      <div className="o-home">
        <div className="o-home__timeline">
          <OutNow rows={timeline.filter((d) => d.days <= 0).reverse()} />
          <ComingUp rows={timeline.filter((d) => d.days > 0)} />
        </div>
        <CatchUp rows={catchUp} />
      </div>
    </>
  );
}
