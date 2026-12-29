// PROTOTYPE, throwaway: Split's Home. A dense agenda by day, today first, and the chosen title
// beside it. A date is written once; its titles are rows of one size under each other, by name.
import { useState } from 'react';

import { type Dated, dateIn, useHome, useNav, whenText } from '../../kit';
import { byDay, type Day, EmptyHome, Months, TimelineSwitch } from '../orbit2/Home';
import { Count, fade, MarkButton, ProgressDots, vars } from '../orbit2/parts';
import { type Choice, Pane, Pick, useChoice } from './pane';

const long = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const short = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

function Row({ row, choice }: { row: Dated; choice: Choice }) {
  const { item, line, days } = row;
  const isChosen = choice.wide && choice.chosen === item.id;
  return (
    <li data-row="" className={`ms-row ${isChosen ? 'is-chosen o-night' : ''}`}>
      <Pick item={item} line={line} choice={choice} />
      {item.kind === 'Series' && item.entry?.status === 'watching' ? (
        <ProgressDots item={item} />
      ) : null}
      {days <= 0 ? (
        <span className="ms-row__act">
          <MarkButton item={item} as="round" />
        </span>
      ) : null}
    </li>
  );
}

function DayGroup({ day, choice }: { day: Day; choice: Choice }) {
  const n = day.rows.length;
  const today = day.days === 0;
  return (
    <li className={`ms-day ${today ? 'is-today' : ''}`}>
      <h3 className="ms-day__date">
        <span className="o-sr">
          {long(day.days)}, {whenText(day.days)}
          {n > 1 ? `, ${n} titles` : ''}
        </span>
        <b
          aria-hidden="true"
          className={today ? 'o-chip o-chip--fade o-bright' : ''}
          style={vars({ '--c': fade(0) })}
        >
          {whenText(day.days)}
        </b>
        <span aria-hidden="true">{short(day.days)}</span>
        {n > 1 ? (
          <span aria-hidden="true" className="ms-day__n">
            {n} titles
          </span>
        ) : null}
      </h3>
      <ul>
        {day.rows.map((row) => (
          <Row key={row.item.id} row={row} choice={choice} />
        ))}
      </ul>
    </li>
  );
}

function Days({ name, days, choice }: { name: string; days: Day[]; choice: Choice }) {
  const n = days.reduce((sum, day) => sum + day.rows.length, 0);
  return (
    <section>
      <h2 className="ms-h2">
        {name} <Count>{n}</Count>
      </h2>
      {n ? null : (
        <p className="o-quiet">
          {name === 'Out now' ? 'Nothing new in the last two weeks.' : 'Nothing with a date ahead.'}
        </p>
      )}
      <ol>
        {days.map((day) => (
          <DayGroup key={day.days} day={day} choice={choice} />
        ))}
      </ol>
    </section>
  );
}

const few = 3;
function CatchUp({ rows, choice }: { rows: Dated[]; choice: Choice }) {
  // An address that names a folded title opens the fold.
  const [all, setAll] = useState(() => rows.findIndex((r) => r.item.id === choice.chosen) >= few);
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="ms-h2">
        Catch up <Count>{rows.length}</Count>
      </h2>
      <div className="ms-day">
        <p className="ms-day__date">
          <span>Out for a while, still waiting</span>
        </p>
        <div>
          <ul>
            {rows.slice(0, all ? undefined : few).map((row) => (
              <Row key={row.item.id} row={row} choice={choice} />
            ))}
          </ul>
          {rows.length > few ? (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(!all)}
              className="o-btn o-btn--small ms-all"
            >
              {all ? 'Show fewer' : `Show all ${rows.length}`}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Agenda() {
  const { catchUp, timeline } = useHome();
  const days = byDay(timeline);
  const out = days.filter((day) => day.days <= 0).reverse();
  const next = days.filter((day) => day.days > 0);
  const today = out[0]?.days === 0 ? out[0].rows.length : 0;
  const choice = useChoice(([...out, ...next][0]?.rows[0] ?? catchUp[0])?.item.id);
  return (
    <div className="ms-split">
      <div ref={choice.list} className="ms-list">
        <div className="ms-head">
          <div>
            <h1 className="o-h1">Timeline</h1>
            <p className="o-quiet">
              {long(0)}. {today ? `${today} out today` : 'Nothing out today'}.
            </p>
          </div>
          <TimelineSwitch />
        </div>
        <Days name="Out now" days={out} choice={choice} />
        <Days name="Coming up" days={next} choice={choice} />
        <CatchUp rows={catchUp} choice={choice} />
      </div>
      <Pane choice={choice} />
    </div>
  );
}

export function Home() {
  const { isEmpty } = useHome();
  const { q } = useNav();
  if (isEmpty) return <EmptyHome />;
  return q.view === 'month' ? <Months /> : <Agenda />;
}
