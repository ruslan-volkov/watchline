// PROTOTYPE, throwaway: Week's Home. A fortnight of days, each a dot that holds one pip per title;
// the chosen day opens into the stage under it. Then the rest of the Timeline by date, and Catch-up.
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';

import {
  type Dated,
  dateIn,
  type Item,
  searchTitles,
  useHome,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import { Months, YearLine } from './Months';
import {
  DayDot,
  hue,
  Icon,
  MarkButton,
  MediaLink,
  Poster,
  PosterCard,
  Progress,
  Switch,
} from './parts';

/** The strip: four days back, today, nine days ahead. Two rows of seven under 900px. */
const first = -4;
const last = 9;
const days = Array.from({ length: last - first + 1 }, (_, i) => first + i);
/** A day's place on the fade: the past is amber, the days ahead walk to pink. */
const dayHue = (day: number) => hue((day - first) / (last - first));

const written = (day: number, options: Intl.DateTimeFormatOptions) =>
  dateIn(day).toLocaleDateString('en-US', options);
const longDate = (day: number) => written(day, { month: 'long', day: 'numeric' });
const shortDate = (day: number) =>
  written(day, {
    month: 'short',
    day: 'numeric',
    ...(dateIn(day).getFullYear() === dateIn(0).getFullYear() ? {} : { year: 'numeric' }),
  });
const weekday = (day: number) => written(day, { weekday: 'long' });
const dayName = (day: number) => (Math.abs(day) < 2 ? whenText(day) : weekday(day));
const titles = (n: number) => `${n} title${n === 1 ? '' : 's'}`;

function byDay(rows: Dated[]) {
  const groups = new Map<number, Dated[]>();
  for (const row of rows) groups.set(row.days, [...(groups.get(row.days) ?? []), row]);
  return [...groups].map(([day, found]) => ({ day, rows: found }));
}
const lineOf = ({ item, line }: Dated) =>
  item.kind === 'Movie' ? ['Movie', item.genres[0]].filter(Boolean).join(' · ') : line;

function useChosenDay() {
  const { q, set } = useNav();
  const asked = Number(q.day ?? 0);
  return {
    day: days.includes(asked) ? asked : 0,
    choose: (day: number) => set({ day: day ? String(day) : '' }),
  };
}

export function ViewSwitch() {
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

/** Each day is a button. Left and right (and up and down, where a week is a row) choose another. */
function Strip({
  countOf,
  day,
  choose,
}: {
  countOf: (day: number) => number;
  day: number;
  choose: (day: number) => void;
}) {
  const onKeyDown = (event: KeyboardEvent) => {
    const weeks = window.innerWidth < 900;
    const to = {
      ArrowLeft: day - 1,
      ArrowRight: day + 1,
      Home: first,
      End: last,
      ...(weeks ? { ArrowUp: day - 7, ArrowDown: day + 7 } : {}),
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    // The prototype's switcher listens to the arrows too.
    event.stopPropagation();
    if (!days.includes(to)) return;
    choose(to);
    document.getElementById(`wk-day-${to}`)?.focus();
  };
  return (
    <div role="toolbar" aria-label="Days" className="wk-strip" onKeyDown={onKeyDown}>
      {days.map((d) => {
        const count = countOf(d);
        const date = dateIn(d);
        return (
          <button
            key={d}
            id={`wk-day-${d}`}
            type="button"
            tabIndex={d === day ? 0 : -1}
            aria-pressed={d === day}
            aria-current={d === 0 ? 'date' : undefined}
            aria-label={`${d === 0 ? 'Today, ' : ''}${weekday(d)}, ${longDate(d)}, ${
              count ? `${count} release${count > 1 ? 's' : ''}` : 'no releases'
            }`}
            onClick={() => choose(d)}
            className={`wk-day wk-hue ${count ? '' : 'wk-day-empty'}`}
            style={dayHue(d)}
          >
            <span className="wk-day-name">
              {d === 0 ? 'Today' : written(d, { weekday: 'short' })}
            </span>
            <span className="wk-day-dot">
              <DayDot count={count} />
            </span>
            <span className="wk-day-date">
              {date.getDate() === 1 ? <small>{written(d, { month: 'short' })}</small> : null}
              {date.getDate()}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** One title on the stage. Every title of a day gets the same drawing. */
function OnStage({ row, large }: { row: Dated; large: boolean }) {
  const { item } = row;
  return (
    <li className="wk-act">
      <MediaLink item={item} label={item.title} className="wk-act-poster">
        <Poster item={item} />
      </MediaLink>
      <div className="wk-act-text">
        <MediaLink item={item} className="wk-act-title" />
        <p className="wk-act-line">{lineOf(row)}</p>
        {item.kind === 'Series' ? <Progress item={item} words={large} /> : null}
        <MarkButton item={item} look="full" />
      </div>
    </li>
  );
}

const layoutOf = (count: number) =>
  count === 0 ? 'none' : count === 1 ? 'one' : count < 4 ? 'few' : count < 6 ? 'row' : 'many';

function Stage({
  day,
  rows,
  busyDays,
  choose,
}: {
  day: number;
  rows: Dated[];
  /** The strip's days that have a title, in order. */
  busyDays: { day: number; rows: Dated[] }[];
  choose: (day: number) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = rows.map((r) => r.item.id).join();
  const before = useRef(shown);
  useEffect(() => {
    // A Mark takes its own button away: don't leave the keyboard nowhere.
    if (before.current !== shown && document.activeElement === document.body)
      heading.current?.focus({ preventScroll: true });
    before.current = shown;
  }, [shown]);
  const earlier = busyDays.findLast((g) => g.day < day);
  const later = busyDays.find((g) => g.day > day);
  const step = (to: typeof later, name: string, icon: string) => (
    <button
      type="button"
      disabled={!to}
      aria-label={
        to
          ? `${name} day with a release: ${weekday(to.day)}, ${longDate(to.day)}`
          : `${name} day with a release: none in this fortnight`
      }
      title={to ? `${dayName(to.day)}, ${titles(to.rows.length)}` : undefined}
      onClick={() => to && choose(to.day)}
      className="wk-round"
    >
      <Icon name={icon} />
    </button>
  );
  return (
    <section
      className={`wk-stage wk-stage-${layoutOf(rows.length)} wk-hue`}
      style={dayHue(day)}
      aria-labelledby="wk-stage"
    >
      <div aria-hidden="true" className="wk-stage-disc">
        <span />
      </div>
      <div className="wk-stage-head">
        <div>
          <h2 id="wk-stage" ref={heading} tabIndex={-1} className="wk-display wk-stage-day">
            {dayName(day)}
          </h2>
          <p className="wk-stage-date">
            {Math.abs(day) < 2 ? `${weekday(day)}, ` : ''}
            {longDate(day)}
            {rows.length ? (
              <b>
                {titles(rows.length)} {day > 0 ? 'coming out' : 'out'}
              </b>
            ) : null}
          </p>
        </div>
        <div className="wk-stage-steps">
          {step(earlier, 'Previous', 'left')}
          {step(later, 'Next', 'right')}
        </div>
      </div>
      {rows.length ? (
        <ul key={day} className="wk-acts">
          {rows.map((row) => (
            <OnStage key={row.item.id} row={row} large={rows.length < 3} />
          ))}
        </ul>
      ) : (
        <div className="wk-quiet">
          <p>
            {day > 0
              ? 'Nothing on your lists comes out that day.'
              : day === 0
                ? 'Nothing is waiting for you today.'
                : 'Nothing is waiting from that day.'}
          </p>
          <div className="wk-quiet-days">
            {[earlier, later].map((g) =>
              g ? (
                <button
                  key={g.day}
                  type="button"
                  onClick={() => choose(g.day)}
                  className="wk-quiet-day wk-hue"
                  style={dayHue(g.day)}
                >
                  <DayDot count={g.rows.length} />
                  <span>
                    <b>{dayName(g.day)}</b>
                    {g.rows.length === 1 ? g.rows[0].item.title : titles(g.rows.length)}
                  </span>
                  <Icon name={g.day < day ? 'left' : 'right'} />
                </button>
              ) : null,
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** One date of the list under the stage: its dot, its date, and everything that shares it. */
function DateGroup({ day, rows }: { day: number; rows: Dated[] }) {
  const near = Math.abs(day) < 15;
  return (
    <li className="wk-date wk-hue" style={dayHue(day)}>
      <span className="wk-date-dot">
        <DayDot count={rows.length} />
      </span>
      <h3 className="wk-date-when">
        {near ? whenText(day) : shortDate(day)}
        <span>
          {near ? written(day, { weekday: 'short', month: 'short', day: 'numeric' }) : weekday(day)}
        </span>
        {rows.length > 1 ? <span>{titles(rows.length)}</span> : null}
      </h3>
      <ul className={day > 0 && rows.length > 1 ? 'wk-date-pairs' : ''}>
        {rows.map((row) => (
          <Row key={row.item.id} row={row}>
            {day <= 0 ? (
              <>
                <Progress item={row.item} />
                <MarkButton item={row.item} />
              </>
            ) : null}
          </Row>
        ))}
      </ul>
    </li>
  );
}

function Row({ row, children }: { row: Dated; children?: ReactNode }) {
  return (
    <li className="wk-row">
      <MediaLink item={row.item} label={row.item.title} className="wk-row-poster">
        <Poster item={row.item} />
      </MediaLink>
      <div className="wk-row-text">
        <MediaLink item={row.item} className="wk-row-title" />
        <p>{lineOf(row)}</p>
      </div>
      {children}
    </li>
  );
}

function Agenda({
  id,
  name,
  rows,
  empty,
}: {
  id: string;
  name: string;
  rows: Dated[];
  empty: string;
}) {
  return (
    <section aria-labelledby={id} className="wk-agenda">
      <h2 id={id} className="wk-h2">
        {name} <span className="wk-count">{rows.length}</span>
      </h2>
      {rows.length ? (
        <ol>
          {byDay(rows).map((g) => (
            <DateGroup key={g.day} day={g.day} rows={g.rows} />
          ))}
        </ol>
      ) : (
        <p className="wk-note">{empty}</p>
      )}
    </section>
  );
}

function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <aside className={`wk-catch ${all ? '' : 'wk-catch-short'}`} aria-labelledby="wk-catch">
      <h2 id="wk-catch" className="wk-h2">
        Catch up <span className="wk-count">{rows.length}</span>
      </h2>
      <p className="wk-note">Out for a while, still waiting for you.</p>
      <ul>
        {rows.slice(0, all ? undefined : 4).map((row) => (
          <Row key={row.item.id} row={row}>
            <MarkButton item={row.item} look="round" />
          </Row>
        ))}
      </ul>
      {rows.length > 4 ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="wk-btn wk-btn-block"
        >
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </aside>
  );
}

/** Home with no entry at all: a fortnight of hollow dots, the invitation, and Trending. */
function Welcome() {
  const { go } = useNav();
  const trending = searchTitles(useItems(), '');
  return (
    <>
      <section className="wk-stage wk-stage-none wk-welcome wk-hue" style={hue(0)}>
        <div aria-hidden="true" className="wk-stage-disc">
          <span />
        </div>
        <div aria-hidden="true" className="wk-welcome-days">
          {days.map((d) => (
            <DayDot key={d} count={0} />
          ))}
        </div>
        <h1 className="wk-display wk-stage-day">An open fortnight</h1>
        <div className="wk-quiet">
          <p>Add what you're watching, and each day here fills with what comes out on it.</p>
          <button type="button" className="wk-btn wk-btn-ink" onClick={() => go('search')}>
            <Icon name="search" />
            Find a movie or series
          </button>
        </div>
      </section>
      <section className="wk-section" aria-labelledby="wk-trending">
        <h2 id="wk-trending" className="wk-h2">
          Trending this week
        </h2>
        <ul className="wk-grid wk-grid-4">
          {trending.map((item: Item) => (
            <PosterCard key={item.id} item={item} note={`${item.kind} · ${item.year}`} />
          ))}
        </ul>
      </section>
    </>
  );
}

const monthName = (day: number) => written(day, { month: 'long' });

export function Home() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q } = useNav();
  const { day, choose } = useChosenDay();
  if (isEmpty) return <Welcome />;
  if (q.view === 'month')
    return (
      <>
        <div className="wk-head">
          <h1 className="wk-display">Month by month</h1>
          <ViewSwitch />
        </div>
        <YearLine rows={dated} />
        <Months rows={dated} />
      </>
    );
  const on = (d: number) => timeline.filter((r) => r.days === d);
  const out = timeline.filter((r) => r.days <= 0);
  const coming = timeline.filter((r) => r.days > 0);
  const onStrip = timeline.filter((r) => r.days >= first && r.days <= last);
  const from = monthName(first);
  const to = monthName(last);
  return (
    <>
      <div className="wk-head wk-head-days">
        <h1 className="wk-display">{from === to ? from : `${from} to ${to}`}</h1>
        <ViewSwitch />
      </div>
      <div className="wk-spans">
        <p>
          Out now <b>{out.length}</b>
        </p>
        <p>
          Coming up <b>{coming.length}</b>
        </p>
      </div>
      <Strip countOf={(d) => on(d).length} day={day} choose={choose} />
      <Stage day={day} rows={on(day)} busyDays={byDay(onStrip)} choose={choose} />
      <div className="wk-under">
        <div>
          <Agenda
            id="wk-out"
            name={on(day).length && day <= 0 ? 'Also out now' : 'Out now'}
            rows={out.filter((r) => r.days !== day).reverse()}
            empty="Nothing else is waiting for a Mark."
          />
          <Agenda
            id="wk-coming"
            name={on(day).length && day > 0 ? 'Also coming up' : 'Coming up'}
            rows={coming.filter((r) => r.days !== day)}
            empty="Nothing else on your lists has a date ahead."
          />
        </div>
        <CatchUp rows={catchUp} />
      </div>
    </>
  );
}
