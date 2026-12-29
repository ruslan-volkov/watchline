// PROTOTYPE, throwaway: Console's Home. The Timeline as an agenda on fixed columns, or as a year line.
import { useState } from 'react';

import { type Dated, dateIn, useItems, useNav, whenText } from '../kit';
import { agenda, usePlace } from './model';
import {
  dayText,
  Icon,
  MarkButton,
  MoreMenu,
  Poster,
  Progress,
  Switch,
  TitleButton,
} from './parts';
import { Results } from './Search';

export function Home() {
  const { catchUp, out, next, dated, isEmpty } = agenda(useItems());
  const { q, openId } = usePlace();
  const { go, set, page } = useNav();
  const Title = openId ? 'h2' : 'h1';
  const month = q.view === 'month';
  if (isEmpty)
    return (
      <>
        <div className="bar">
          <Title>Trending this week</Title>
        </div>
        <p className="lead">Add what you’re watching, and this page fills with what’s next.</p>
        <Results query="" />
      </>
    );
  return (
    <>
      <div className="bar">
        <Title>Timeline</Title>
        <Switch
          label="Timeline as"
          options={{ list: 'List', month: 'Month' }}
          value={month ? 'month' : 'list'}
          pick={(view) => (page === 'media' ? go('home', { view }) : set({ view }))}
        />
      </div>
      {month ? (
        <>
          <YearLine rows={dated} />
          <Shelves rows={dated} />
        </>
      ) : (
        <div className="home">
          <div className="agenda">
            <Section name="Out now" rows={out} empty="Nothing new in the last two weeks." />
            <Section name="Coming up" rows={next} empty="No dates ahead on your lists." />
          </div>
          {catchUp.length ? <CatchUp rows={catchUp} /> : null}
        </div>
      )}
    </>
  );
}

/** Rows of the same day share one date, and say how many they are. */
function Section({ name, rows, empty }: { name: string; rows: Dated[]; empty: string }) {
  const id = `agenda-${name.replace(' ', '-')}`;
  return (
    <section aria-labelledby={id} className={name === 'Out now' ? 'out' : 'coming'}>
      <h3 id={id}>
        {name} <span>{rows.length}</span>
      </h3>
      {rows.length ? null : <p className="none-here">{empty}</p>}
      <ul>
        {rows.map((d) => (
          <Row key={d.item.id} d={d} day={rows.filter((r) => r.days === d.days)} />
        ))}
      </ul>
    </section>
  );
}

function Row({ d, day }: { d: Dated; day: Dated[] }) {
  const { openId } = usePlace();
  const { item, days } = d;
  const nth = day.indexOf(d);
  const date = (
    <>
      <time dateTime={dateIn(days).toISOString().slice(0, 10)}>{dayText(days)}</time>
      <span>{whenText(days)}</span>
    </>
  );
  return (
    <li
      data-row=""
      data-selected={openId === item.id || undefined}
      data-today={days === 0 || undefined}
      className={nth ? 'repeated' : ''}
    >
      <span className="date">
        {nth ? <span className="hidden-text">{date}</span> : date}
        {nth === 1 ? <span className="many">{day.length} titles</span> : null}
      </span>
      <Poster item={item} />
      <span className="what">
        <TitleButton item={item} />
        <span className="line">{d.line}</span>
      </span>
      <Progress item={item} />
      <span className="do">
        <MarkButton item={item} />
        <MoreMenu item={item} />
      </span>
    </li>
  );
}

const few = 6;
function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  const { openId } = usePlace();
  return (
    <section aria-labelledby="catch-up" className="catch-up">
      <h3 id="catch-up">
        Catch up <span>{rows.length}</span>
      </h3>
      <ul>
        {rows.slice(0, all ? undefined : few).map(({ item, line }) => (
          <li key={item.id} data-row="" data-selected={openId === item.id || undefined}>
            <Poster item={item} />
            <span className="what">
              <TitleButton item={item} />
              <span className="line">{line}</span>
            </span>
            <span className="do">
              <MarkButton item={item} />
            </span>
          </li>
        ))}
      </ul>
      {rows.length > few ? (
        <button type="button" className="text" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </section>
  );
}

const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const thisMonth = monthOf(new Date());
const nameOf = (m: number, month: 'long' | 'short' = 'short') =>
  new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('en-US', { month });
const yearOf = (m: number) => Math.floor(m / 12);
const inMonth = (rows: Dated[], m: number) => rows.filter((r) => monthOf(dateIn(r.days)) === m);

/** In the year line a day with several titles shows its date once, with how many there are. */
function Hung({ d, day = [d] }: { d: Dated; day?: Dated[] }) {
  const { openId } = usePlace();
  const date = dateIn(d.days);
  return (
    <div
      className="hung"
      data-row=""
      data-selected={openId === d.item.id || undefined}
      data-today={d.days === 0 || undefined}
    >
      <TitleButton item={d.item}>
        <span className={day.indexOf(d) ? 'hidden-text' : 'day'}>
          <b>{date.getDate()}</b>
          <span>{date.toLocaleDateString('en-US', { weekday: 'short' })}</span>
          {day.length > 1 ? <span className="many">{day.length} titles</span> : null}
        </span>
        <Poster item={d.item} />
        <span className="name">{d.item.title}</span>
        <span className="line">{d.item.kind === 'Movie' ? 'Movie' : d.line.split(' · ')[0]}</span>
      </TitleButton>
    </div>
  );
}

/** Twelve months across, posters under each one with the day on them. */
function YearLine({ rows }: { rows: Dated[] }) {
  const [from, setFrom] = useState(thisMonth - 1);
  const months = Array.from({ length: 12 }, (_, i) => from + i);
  return (
    <div className="year">
      <div className="year-bar">
        <p>
          {nameOf(from)} {yearOf(from)} – {nameOf(from + 11)} {yearOf(from + 11)}
        </p>
        <button
          type="button"
          className="plain"
          disabled={from === thisMonth - 1}
          onClick={() => setFrom(thisMonth - 1)}
        >
          Today
        </button>
        <button
          type="button"
          className="plain only-icon"
          aria-label="Six months back"
          title="Six months back"
          onClick={() => setFrom(from - 6)}
        >
          <Icon name="left" />
        </button>
        <button
          type="button"
          className="plain only-icon"
          aria-label="Six months on"
          title="Six months on"
          onClick={() => setFrom(from + 6)}
        >
          <Icon name="right" />
        </button>
      </div>
      <ol>
        {months.map((m) => {
          const here = inMonth(rows, m);
          return (
            <li
              key={m}
              data-now={m === thisMonth || undefined}
              data-bare={!here.length || undefined}
            >
              <h3>
                {nameOf(m)}
                {m === from || m % 12 === 0 ? <span>{yearOf(m)}</span> : null}
              </h3>
              {here.map((d) => (
                <Hung key={d.item.id} d={d} day={here.filter((h) => h.days === d.days)} />
              ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A month cut where a day holds several titles: that day is a run of its own, the days between share one. */
function byDay(rows: Dated[]) {
  const many = (d?: Dated) => rows.filter((r) => r.days === d?.days).length > 1;
  const runs: Dated[][] = [];
  for (const d of rows) {
    const last = runs.at(-1)?.[0];
    if (last && (many(d) ? last.days === d.days : !many(last))) runs.at(-1)?.push(d);
    else runs.push([d]);
  }
  return runs;
}
function Shelf({ run }: { run: Dated[] }) {
  const { days } = run[0];
  const oneDay = run.length > 1 && run.every((d) => d.days === days);
  return (
    <>
      {oneDay ? (
        <p className="same-day" data-today={days === 0 || undefined}>
          <b>{dayText(days)}</b> {run.length} titles
        </p>
      ) : null}
      <div className={oneDay ? 'one-day' : ''}>
        {run.map((d) => (
          <Hung key={d.item.id} d={d} />
        ))}
      </div>
    </>
  );
}

/** The same by month as shelves, where twelve columns don't fit. */
function Shelves({ rows }: { rows: Dated[] }) {
  const [past, setPast] = useState(false);
  const months = [...new Set(rows.map((r) => monthOf(dateIn(r.days))))];
  const earlier = months.filter((m) => m < thisMonth).length;
  return (
    <div className="shelves">
      {earlier ? (
        <button type="button" className="text" aria-expanded={past} onClick={() => setPast(!past)}>
          {past ? 'Hide earlier months' : `Show ${earlier} earlier months`}
        </button>
      ) : null}
      {months
        .filter((m) => past || m >= thisMonth)
        .map((m) => (
          <section key={m} data-now={m === thisMonth || undefined}>
            <h3>
              {nameOf(m, 'long')} <span>{yearOf(m)}</span>
            </h3>
            {byDay(inMonth(rows, m)).map((run) => (
              <Shelf key={run[0].item.id} run={run} />
            ))}
          </section>
        ))}
    </div>
  );
}
