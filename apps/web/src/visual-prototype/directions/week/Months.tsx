// PROTOTYPE, throwaway: Week's month view. A year line on a desktop, shelves on a phone; in both,
// the titles of one day stand together under that day's number.
import { useState } from 'react';

import { type Dated, dateIn } from '../../kit';
import { hue, Icon, MediaLink, Poster } from './parts';

const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const yearOf = (m: number) => Math.floor(m / 12);
const nameOf = (m: number, style: 'long' | 'short' = 'long') =>
  new Date(yearOf(m), m % 12, 1).toLocaleDateString('en-US', { month: style });
const spoken = (day: number) =>
  dateIn(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

function daysOf(rows: Dated[], m: number) {
  const found = rows.filter((r) => monthOf(dateIn(r.days)) === m).sort((a, b) => a.days - b.days);
  return [...new Set(found.map((r) => r.days))].map((day) => ({
    day,
    rows: found.filter((r) => r.days === day),
  }));
}

/** One day of a month. From three titles on, the year line crops their posters, all alike. */
function MonthDay({ day, rows }: { day: number; rows: Dated[] }) {
  return (
    <section
      aria-label={`${spoken(day)}, ${rows.length} title${rows.length > 1 ? 's' : ''}`}
      className={`wk-mday ${rows.length > 1 ? 'wk-mday-shared' : ''} ${rows.length > 2 ? 'wk-mday-busy' : ''}`}
    >
      <p aria-hidden="true" className={`wk-mday-head ${day === 0 ? 'wk-mday-today' : ''}`}>
        <b>{dateIn(day).getDate()}</b>
        {rows.length > 1 ? <span>{rows.length} titles</span> : null}
      </p>
      <ul>
        {rows.map((r) => (
          <li key={r.item.id}>
            <MediaLink item={r.item} label={`${r.item.title}, ${spoken(day)}`} className="wk-dated">
              <Poster item={r.item} />
              <span>{r.item.title}</span>
            </MediaLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function YearLine({ rows }: { rows: Dated[] }) {
  const thisMonth = monthOf(new Date());
  const [from, setFrom] = useState(thisMonth - 1);
  const months = Array.from({ length: 12 }, (_, i) => from + i);
  return (
    <div className="wk-year">
      <div className="wk-year-head">
        <h2 className="wk-h2">
          {nameOf(from, 'short')} {yearOf(from)} to {nameOf(from + 11, 'short')} {yearOf(from + 11)}
        </h2>
        {from === thisMonth - 1 ? null : (
          <button type="button" className="wk-btn" onClick={() => setFrom(thisMonth - 1)}>
            Back to today
          </button>
        )}
        <button
          type="button"
          aria-label="Six months back"
          className="wk-round"
          onClick={() => setFrom(from - 6)}
        >
          <Icon name="left" />
        </button>
        <button
          type="button"
          aria-label="Six months on"
          className="wk-round"
          onClick={() => setFrom(from + 6)}
        >
          <Icon name="right" />
        </button>
      </div>
      <ol className="wk-lanes">
        {months.map((m, n) => {
          const found = daysOf(rows, m);
          return (
            <li
              key={m}
              className={`wk-lane wk-hue ${m === thisMonth ? 'wk-lane-now' : ''} ${found.length ? '' : 'wk-lane-empty'}`}
              style={hue(n / 11)}
            >
              <h3>
                {nameOf(m, 'short')}
                <span>{m === from || m % 12 === 0 ? yearOf(m) : ''}</span>
              </h3>
              {found.map((g) => (
                <MonthDay key={g.day} day={g.day} rows={g.rows} />
              ))}
              {found.length ? null : <span className="wk-sr">Nothing</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Under 900px: a shelf per month that has something, day by day. */
export function Months({ rows }: { rows: Dated[] }) {
  const thisMonth = monthOf(new Date());
  const [past, setPast] = useState(false);
  const months = [...new Set(rows.map((r) => monthOf(dateIn(r.days))))].sort((a, b) => a - b);
  const earlier = months.filter((m) => m < thisMonth);
  const shown = past ? months : months.filter((m) => m >= thisMonth);
  return (
    <div className="wk-shelves">
      {earlier.length ? (
        <button
          type="button"
          aria-expanded={past}
          onClick={() => setPast(!past)}
          className="wk-btn"
        >
          {past
            ? 'Hide earlier months'
            : `Show ${earlier.length} earlier month${earlier.length > 1 ? 's' : ''}`}
        </button>
      ) : null}
      {shown.map((m) => (
        <section
          key={m}
          className="wk-shelf wk-hue"
          style={hue(Math.min(Math.max(m - thisMonth, 0) / 11, 1))}
        >
          <h2 className="wk-display">
            {nameOf(m)} <span>{yearOf(m)}</span>
          </h2>
          {daysOf(rows, m).map((g) => (
            <MonthDay key={g.day} day={g.day} rows={g.rows} />
          ))}
        </section>
      ))}
    </div>
  );
}
