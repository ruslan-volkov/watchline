// PROTOTYPE, throwaway: Agenda's Home. "Today" is an ordinary heading over everything out today,
// as equal cards, each with its own Mark. Under it the Timeline is an agenda: the date in a bead on
// a dotted rail, written once, and one card of everything on that date. Days further than two weeks
// off are posters under their dates. Catch-up is a card at the side. As months: Orbit II's.
import { useState } from 'react';

import { type Dated, dateIn, home, useItems, useNav, whenText } from '../../kit';
import { byDay, type Day, EmptyHome, Months, TimelineSwitch } from '../orbit2/Home';
import {
  Count,
  Heading,
  MarkButton,
  MediaLink,
  Poster,
  ProgressDots,
  seasonBeside,
  vars,
} from '../orbit2/parts';

const longDate = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const weekday = (days: number) => dateIn(days).toLocaleDateString('en-US', { weekday: 'long' });
const monthDay = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
/** A date past the rail: the year is said when it isn't this one. */
const farDate = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(dateIn(days).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  });
const titles = (n: number) => `${n} title${n > 1 ? 's' : ''}`;
const count = (days: Day[]) => days.reduce((sum, day) => sum + day.rows.length, 0);

/** The most cards "Today" shows before it folds: two rows of three. */
const mostToday = 6;
/** The most titles a date on the rail shows before it folds. */
const mostInDay = 6;
/** Past this many days a date leaves the rail for the posters of "Later". */
const railDays = 14;

/**
 * Only for looking at other counts: `today=9` in the address puts that many titles out today (0 to
 * 9) and `later=8` puts that many on one day, 38 days from now (up to 8; `in=3` moves that day to 3
 * days from now). Nothing is stored, and the month view doesn't follow.
 */
const demoToday = [
  'slow-horses',
  'the-last-of-us',
  'the-pitt',
  'severance',
  'dune-part-three',
  'silo',
  'hacks',
  'avengers-doomsday',
  'the-bear',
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

/**
 * One title out today: the poster, its name and Episode, its Progress as the card's last line, and
 * its own Mark as the round check in the card's corner, over the count. A card with a row to
 * itself lays the same four out side by side, the check at the end as on the rail.
 */
function TodayCard({ row }: { row: Dated }) {
  const { item, line } = row;
  return (
    <li className="ja-slot">
      <div className="ja-card">
        <MediaLink item={item} label={`${item.title}, ${line}`} className="ja-card__poster">
          <Poster item={item} />
        </MediaLink>
        <div className="ja-card__text">
          <MediaLink item={item} className="ja-card__title" />
          <p className="ja-card__line">{line}</p>
        </div>
        <div className="ja-card__mark">
          <MarkButton item={item} as="round" />
        </div>
        <div className="ja-card__progress">
          <ProgressDots item={item} season={seasonBeside(line)} />
        </div>
      </div>
    </li>
  );
}

/**
 * Everything out today, at one size and by name. Up to three share a row, four make two rows of
 * two, more wrap in threes; past six the rest wait behind "Show all", so nine take no more room
 * than six. With nothing out it is one line, and the page goes on to the next date.
 */
function Today({ day, next }: { day?: Day; next?: Dated }) {
  const [all, setAll] = useState(false);
  if (!day)
    return (
      <p className="ja-quiet-day">
        Nothing new is out today.
        {next ? ` Next: ${next.item.title}, ${whenText(next.days).toLowerCase()}.` : ''}
      </p>
    );
  const n = day.rows.length;
  const shown = all || n <= mostToday ? day.rows : day.rows.slice(0, mostToday);
  const cols = n === 4 ? 2 : Math.min(n, 3);
  return (
    <section aria-labelledby="ja-today" className="ja-block">
      <ul className={`ja-today ja-today--${cols}`}>
        {shown.map((row) => (
          <TodayCard key={row.item.id} row={row} />
        ))}
      </ul>
      {n > mostToday ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="o-btn ja-fold"
        >
          {all ? 'Show fewer' : `Show all ${n} out today`}
        </button>
      ) : null}
    </section>
  );
}

/**
 * One date on the rail: when, the date's bead (with the count when several titles share it) and one
 * card of everything on it. What is already out has its Progress and its Mark. A long day folds.
 */
function RailDay({ day, out }: { day: Day; out: boolean }) {
  const [all, setAll] = useState(false);
  const date = dateIn(day.days);
  const n = day.rows.length;
  const shown = all || n <= mostInDay ? day.rows : day.rows.slice(0, mostInDay - 1);
  return (
    <li className={`ja-day ${out ? 'ja-day--out' : ''}`}>
      <h3 className="ja-day__when">
        {whenText(day.days)}
        <span>{weekday(day.days)}</span>
        <span className="o-sr">
          , {monthDay(day.days)}
          {n > 1 ? `, ${titles(n)}` : ''}
        </span>
      </h3>
      <span aria-hidden="true" className="o-bead ja-day__bead">
        <b>{date.getDate()}</b>
        {date.toLocaleDateString('en-US', { month: 'short' })}
        {n > 1 ? <span className="o-bead__count">{n}</span> : null}
      </span>
      <div className="ja-day__card">
        <ul>
          {shown.map(({ item, line }) => (
            <li key={item.id} className="ja-row">
              <MediaLink item={item} className="o-row__main">
                <Poster item={item} small />
                <span className="o-row__text">
                  <span className="o-row__title">{item.title}</span>
                  <span className="o-row__sub">{line}</span>
                </span>
              </MediaLink>
              {out && item.kind === 'Series' ? (
                <span className="ja-row__progress">
                  <ProgressDots item={item} season={seasonBeside(line)} />
                </span>
              ) : null}
              {out ? <MarkButton item={item} as="round" /> : null}
            </li>
          ))}
        </ul>
        {n > mostInDay ? (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className="o-btn o-btn--small ja-day__fold"
          >
            {all ? 'Show fewer' : `Show ${n - shown.length} more from this day`}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** The end of the rail: dates too far off for a row each. One date over the posters that share it. */
function Later({ days }: { days: Day[] }) {
  return (
    <li className="ja-day ja-day--later">
      <h3 className="ja-day__when">
        Later
        <span>{count(days)} more</span>
      </h3>
      <span aria-hidden="true" className="ja-day__end" />
      <ul className="ja-later">
        {days.map((day) => {
          const n = day.rows.length;
          return (
            <li key={day.days} className="ja-cluster" style={vars({ '--n': n })}>
              <h4 className="ja-cluster__when">
                {farDate(day.days)}
                {n > 1 ? (
                  <Count>
                    {n}
                    <span className="o-sr"> titles</span>
                  </Count>
                ) : null}
              </h4>
              <ul>
                {day.rows.map(({ item, line }) => (
                  <li key={item.id}>
                    <MediaLink
                      item={item}
                      label={`${item.title}, ${line}, ${monthDay(day.days)}`}
                      className="ja-later__item"
                    >
                      <Poster item={item} />
                      <span className="ja-later__title">{item.title}</span>
                    </MediaLink>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <aside className="o-card o-catch ja-catch" aria-labelledby="ja-catch-up">
      <Heading count={rows.length} tone="raspberry" id="ja-catch-up">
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

export function Home() {
  const { catchUp, timeline, isEmpty } = useDays();
  const { q } = useNav();
  if (isEmpty) return <EmptyHome />;
  if (q.view === 'month') return <Months />;
  // Out now, the latest day first. Today's titles are the block at the top; the days before follow.
  const out = byDay(timeline.filter((d) => d.days <= 0)).reverse();
  const today = out[0]?.days === 0 ? out[0] : undefined;
  const earlier = today ? out.slice(1) : out;
  const coming = timeline.filter((d) => d.days > 0);
  const soon = byDay(coming.filter((d) => d.days <= railDays));
  const later = byDay(coming.filter((d) => d.days > railDays));
  return (
    <>
      <div className="o-pagehead ja-head">
        <div>
          <p className="o-accent">{longDate(0)}</p>
          <h1 id="ja-today" className="o-h1">
            Today
            {today ? (
              <Count>
                {today.rows.length}
                <span className="o-sr"> out today</span>
              </Count>
            ) : null}
          </h1>
        </div>
        <TimelineSwitch />
      </div>
      <div className="ja-home">
        <div className="ja-main">
          <Today day={today} next={coming[0]} />
          {earlier.length ? (
            <section className="ja-block">
              <Heading count={count(earlier)} tone="mid">
                {today ? 'Also out now' : 'Out now'}
              </Heading>
              <ol className="ja-rail">
                {earlier.map((day) => (
                  <RailDay key={day.days} day={day} out />
                ))}
              </ol>
            </section>
          ) : null}
          <section className="ja-block">
            <Heading count={coming.length}>Coming up</Heading>
            {coming.length ? (
              <ol className="ja-rail">
                {soon.map((day) => (
                  <RailDay key={day.days} day={day} out={false} />
                ))}
                {later.length ? <Later days={later} /> : null}
              </ol>
            ) : (
              <p className="o-quiet">Nothing on your lists has a date ahead yet.</p>
            )}
          </section>
        </div>
        <CatchUp rows={catchUp} />
      </div>
    </>
  );
}
