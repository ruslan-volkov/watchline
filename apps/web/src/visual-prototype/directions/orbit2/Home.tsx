// PROTOTYPE, throwaway: Orbit II's Home. "Next up" is the logo itself, and on its fading arm a dot
// is a day, not a title: the nearest day is the largest dot. A day with one title wears its poster;
// a day with several holds them as small dots of one size, with their count on the date. Choosing a
// day fills the panel beside the arm with every title of that day, each with its Mark. Same-day
// titles are never ranked: they go by name, and Out now, Coming up and the month view group them
// under their one date.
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
  seasonBeside,
  StatusSelect,
  Switch,
  vars,
} from './parts';

const centre = { x: spiral.width / 2, y: spiral.height / 2 };
const fading = spiral.dots.filter((d) => d.arm === 0);
const raspberry = spiral.dots.filter((d) => d.arm === 1);
/** How many of the fading arm's eight dots can carry a day. Past that, the next dot counts the rest. */
const mostDays = 7;

/** Everything dated on one day. Its titles go by name: nothing ranks one above another. */
export type Day = { days: number; rows: Dated[] };
export function byDay(rows: Dated[]): Day[] {
  const found = new Map<number, Dated[]>();
  for (const row of rows) found.set(row.days, [...(found.get(row.days) ?? []), row]);
  return [...found]
    .map(([days, same]) => ({
      days,
      rows: same.sort((a, b) => a.item.title.localeCompare(b.item.title)),
    }))
    .sort((a, b) => a.days - b.days);
}

/** The way out from the centre of the mark at a dot: where its date sits on its edge. */
const outward = (d: (typeof spiral.dots)[number]) => Math.atan2(d.cy - centre.y, d.cx - centre.x);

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
    // How far the date leans out of the dot. The first dot's date has the panel beside it.
    '--out': d.step === 0 ? 0 : 0.3,
  });
}

const monthDay = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const longDate = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
/** A date short enough to sit on a dot. The nearest dots are the largest, so they get the words. */
const dotDate = (days: number) =>
  days <= 1 ? whenText(days) : days < 7 ? `In ${days} days` : monthDay(days);
const releases = (n: number) => `${n} release${n > 1 ? 's' : ''}`;

const jump = (id: string) => {
  const target = document.getElementById(id);
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  target?.focus({ preventScroll: true });
};

export function TimelineSwitch() {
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

/** The most posters a day's dot shows. With more, six ring a dot that counts the others. */
const mostInDot = 7;
/**
 * A day's titles as equal circles packed in its dot: a pair, a triangle, a square, a ring; from
 * seven on, six around one. Positions and radius are in the dot's own radius. The ring is turned
 * so that the date, at `label` on the dot's edge, falls between two posters and not on one.
 */
function Cluster({ rows, label }: { rows: Dated[]; label: number }) {
  const over = rows.length > mostInDot ? rows.length - (mostInDot - 1) : 0;
  const shown = over ? rows.slice(0, mostInDot - 1) : rows;
  const ring = Math.min(shown.length, 6);
  const sin = Math.sin(Math.PI / ring);
  const r = sin / (1 + sin);
  const start = label + Math.PI / ring;
  const spot = (k: number) => {
    const angle = start + (k * 2 * Math.PI) / ring;
    const [cx, cy] = k < ring ? [(1 - r) * Math.cos(angle), (1 - r) * Math.sin(angle)] : [0, 0];
    return vars({ '--cx': +cx.toFixed(3), '--cy': +cy.toFixed(3), '--r': +r.toFixed(3) });
  };
  return (
    <span className="o-cluster">
      {shown.map((d, k) => (
        <span key={d.item.id} className="o-cluster__spot" style={spot(k)}>
          <Poster item={d.item} round />
        </span>
      ))}
      {over ? (
        <span className="o-cluster__spot o-cluster__more" style={spot(ring)}>
          <b>+{over}</b>
        </span>
      ) : null}
    </span>
  );
}

/** One title of a day that holds several: its poster, its name, what it is, and its Mark. */
function Pick({ row }: { row: Dated }) {
  return (
    <li className="o-pick">
      <div className="o-pick__poster">
        <MediaLink
          item={row.item}
          label={`${row.item.title}, ${row.line}`}
          className="o-pick__link"
        >
          <Poster item={row.item} />
        </MediaLink>
        <MarkButton item={row.item} as="round" />
      </div>
      <p className="o-pick__title">{row.item.title}</p>
      <p className="o-pick__line">{row.line}</p>
    </li>
  );
}

/** Beside the arm: the chosen day. One title is set large; several are a shelf, each with its Mark. */
function DayPanel({ day, colour }: { day: Day; colour: string }) {
  const n = day.rows.length;
  const [only] = day.rows;
  const when = (
    <p className="o-hero__when">
      <span className="o-chip o-chip--fade o-bright" style={vars({ '--c': colour })}>
        {whenText(day.days)}
      </span>
      <span>{longDate(day.days)}</span>
    </p>
  );
  if (n === 1)
    return (
      <>
        {when}
        <MediaLink item={only.item} className="o-hero__title" />
        <p className="o-hero__line">{only.line}</p>
        <div className="o-hero__actions">
          <MarkButton item={only.item} as="pop" />
          {only.item.kind === 'Series' ? (
            <ProgressDots item={only.item} season={seasonBeside(only.line)} />
          ) : null}
        </div>
      </>
    );
  const cols = n <= 5 ? n : Math.min(5, Math.ceil(n / 2));
  return (
    <>
      {when}
      <h2 className="o-hero__title o-hero__title--day">
        {day.days === 0
          ? `${n} out today`
          : day.days === 1
            ? `${n} out tomorrow`
            : `${n} out on ${monthDay(day.days)}`}
      </h2>
      <ul className={`o-picks ${n <= 3 ? 'is-few' : ''}`} style={vars({ '--cols': cols })}>
        {day.rows.map((row) => (
          <Pick key={row.item.id} row={row} />
        ))}
      </ul>
    </>
  );
}

/** The hero: the mark on its aubergine ground. Each dot of the fading arm is a day to choose. */
function NextUp({ ahead, behind }: { ahead: Dated[]; behind: number }) {
  const days = byDay(ahead);
  const shown = days.length <= mostDays ? days : days.slice(0, mostDays - 1);
  const rest = days.length - shown.length;
  const [picked, pick] = useState<number | null>(null);
  // The nearest day is chosen until the person chooses another, and again once theirs has emptied.
  const at = Math.max(
    0,
    shown.findIndex((day) => day.days === picked),
  );
  const chosen = shown.at(at);
  return (
    <section className="o-hero o-hero--next o-night" aria-labelledby="o-next-up">
      <div className="o-hero__head">
        <h1 id="o-next-up" className="o-accent o-hero__eyebrow">
          Next up
        </h1>
        <div className="o-hero__switch">
          <TimelineSwitch />
        </div>
      </div>
      <div className="o-arm">
        <ol className="o-arm__list" aria-label="The days ahead, nearest first">
          {shown.map((day, n) => {
            const count = day.rows.length;
            const titles = day.rows.map((d) => d.item.title).join(', ');
            return (
              <li
                key={day.days}
                className={`o-arm__dot o-arm__dot--day ${count > 1 ? 'is-many' : ''} ${day === chosen ? 'is-chosen' : ''}`}
                style={place(fading[n])}
              >
                <button
                  type="button"
                  aria-pressed={day === chosen}
                  aria-controls="o-day-panel"
                  aria-label={`${whenText(day.days)}, ${count > 1 ? `${releases(count)}: ` : ''}${titles}`}
                  onClick={() => pick(day.days)}
                  className="o-arm__pick"
                >
                  {count > 1 ? (
                    <Cluster rows={day.rows} label={outward(fading[n])} />
                  ) : (
                    <Poster item={day.rows[0].item} round />
                  )}
                </button>
                <span aria-hidden="true" className="o-arm__when">
                  {dotDate(day.days)}
                  {count > 1 ? <b>{count}</b> : null}
                </span>
              </li>
            );
          })}
        </ol>
        {fading.slice(shown.length).map((d, n) =>
          n === 0 && rest > 0 ? (
            <button
              key={d.step}
              type="button"
              className="o-arm__dot o-arm__dot--more"
              style={place(d)}
              onClick={() => jump('o-coming-up')}
              aria-label={`${rest} more days coming up`}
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
      <div id="o-day-panel" className="o-hero__panel">
        {chosen ? (
          <DayPanel key={chosen.days} day={chosen} colour={fade(at / 7)} />
        ) : (
          <p className="o-hero__line">
            Nothing on your lists has a date ahead. What is out already is below.
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * One date of the Timeline and everything on it. A day with one title is a capsule; a day with
 * several is the same capsule grown taller, with its count on the date's bead.
 */
function DayCard({ day, out = false }: { day: Day; out?: boolean }) {
  const date = dateIn(day.days);
  const n = day.rows.length;
  return (
    <li className={`o-daycard ${out ? 'o-daycard--out' : ''} ${n > 1 ? 'is-many' : ''}`}>
      <h3 className="o-sr">
        {longDate(day.days)}, {whenText(day.days)}
        {n > 1 ? `, ${releases(n)}` : ''}
      </h3>
      <div className="o-daycard__date" aria-hidden="true">
        <span className={`o-bead ${day.days === 0 ? 'is-today' : ''}`}>
          <b>{date.getDate()}</b>
          {date.toLocaleDateString('en-US', { month: 'short' })}
          {n > 1 ? <span className="o-bead__count">{n}</span> : null}
        </span>
        {out ? (
          <span
            className="o-chip o-chip--fade o-bright"
            style={vars({ '--c': fade(Math.min(1, -day.days / 14)) })}
          >
            {whenText(day.days)}
          </span>
        ) : null}
      </div>
      <ul className="o-daycard__rows">
        {day.rows.map((d) => (
          <li key={d.item.id} className="o-dayrow">
            <MediaLink item={d.item} className="o-row__main">
              <Poster item={d.item} small />
              <span className="o-row__text">
                <span className="o-row__title">{d.item.title}</span>
                <span className="o-row__sub">{d.line}</span>
              </span>
            </MediaLink>
            {out ? (
              <span className="o-dayrow__acts">
                {d.item.kind === 'Series' ? (
                  <ProgressDots item={d.item} season={seasonBeside(d.line)} />
                ) : null}
                <MarkButton item={d.item} />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {out ? null : (
        <span aria-hidden="true" className="o-daycard__when">
          {whenText(day.days)}
        </span>
      )}
    </li>
  );
}

function OutNow({ rows }: { rows: Dated[] }) {
  return (
    <section>
      <Heading count={rows.length} tone="mid">
        Out now
      </Heading>
      {rows.length ? (
        <ol className="o-days">
          {byDay(rows)
            .reverse()
            .map((day) => (
              <DayCard key={day.days} day={day} out />
            ))}
        </ol>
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
      <ol className="o-days">
        {byDay(rows).map((day) => (
          <DayCard key={day.days} day={day} />
        ))}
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
              <Poster item={d.item} small />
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
  byDay(rows.filter((r) => monthOf(dateIn(r.days)) === m));

/** A poster with its title under it and, when it has its date to itself, the day in a dot on the corner. */
function DayPoster({ row, dot = true }: { row: Dated; dot?: boolean }) {
  return (
    <MediaLink
      item={row.item}
      label={`${row.item.title}, ${row.line}, ${dateIn(row.days).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`}
      className="o-day"
    >
      <span className="o-day__frame">
        <Poster item={row.item} />
        {dot ? (
          <span className={`o-day__dot ${row.days === 0 ? 'is-today' : ''}`}>
            {dateIn(row.days).getDate()}
          </span>
        ) : null}
      </span>
      <span className="o-day__title">{row.item.title}</span>
      <span className="o-day__line">{row.line}</span>
    </MediaLink>
  );
}

/** A date in the month view. Several titles share one tray, under one date dot and their count. */
function DayStack({ day }: { day: Day }) {
  const n = day.rows.length;
  if (n === 1) return <DayPoster row={day.rows[0]} />;
  return (
    <section
      className="o-tray"
      aria-label={`${dateIn(day.days).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}, ${n} titles`}
    >
      <p aria-hidden="true" className="o-tray__head">
        <span className={`o-day__dot ${day.days === 0 ? 'is-today' : ''}`}>
          {dateIn(day.days).getDate()}
        </span>
        <span className="o-tray__long">{n} titles</span>
        <span className="o-tray__short">×{n}</span>
      </p>
      {day.rows.map((row) => (
        <DayPoster key={row.item.id} row={row} dot={false} />
      ))}
    </section>
  );
}

/** A desktop's year: twelve beads on a dotted line, each month's dates hanging under its bead. */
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
              {found.map((day) => (
                <DayStack key={day.days} day={day} />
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
            {inMonth(rows, m).map((day) => (
              <DayStack key={day.days} day={day} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Nobody's lists yet: the mark as it is, an invitation, and this week's Trending. */
export function EmptyHome() {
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

/** Home as months: the whole page. */
export function Months() {
  const { dated } = useHome();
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
}

export function Home() {
  const { catchUp, timeline, isEmpty } = useHome();
  const { q } = useNav();
  if (isEmpty) return <EmptyHome />;
  if (q.view === 'month') return <Months />;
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
