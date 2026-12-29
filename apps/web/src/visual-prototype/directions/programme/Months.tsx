// PROTOTYPE, throwaway: the Timeline by month in the "programme" direction. A year line on a
// desktop, one shelf per month under 900px.
import { useState } from 'react';

import { type Dated, dateIn } from '../../kit';
import { dayNumber, longDate, MediaLink, Plate } from './parts';

const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const nameOf = (m: number, style: 'long' | 'short') =>
  new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('en-US', { month: style });
const yearOf = (m: number) => Math.floor(m / 12);
const inMonth = (rows: Dated[], m: number) =>
  rows.filter((r) => monthOf(dateIn(r.days)) === m).sort((a, b) => a.days - b.days);

/** `again`: the row above is on the same day, so its number is not set twice. */
function DatedPlate({ row, again = false }: { row: Dated; again?: boolean }) {
  return (
    <MediaLink item={row.item} className={`p-dated ${row.days === 0 ? 'p-dated-today' : ''}`}>
      {again ? null : (
        <span aria-hidden="true" className="p-dated-day">
          {dayNumber(row.days)}
        </span>
      )}
      <Plate item={row.item} days={row.days} />
      <span className="p-dated-title">{row.item.title}</span>
      <span className="p-hidden">
        , {row.line}, {longDate(row.days)}
      </span>
    </MediaLink>
  );
}

export function YearLine({ rows }: { rows: Dated[] }) {
  const thisMonth = monthOf(new Date());
  const [from, setFrom] = useState(thisMonth - 1);
  const months = Array.from({ length: 12 }, (_, i) => from + i);
  return (
    <section aria-labelledby="p-year">
      <div className="p-yearhead">
        <button type="button" aria-label="Six months back" onClick={() => setFrom(from - 6)}>
          ←
        </button>
        <h2 id="p-year">
          {nameOf(from, 'long')} {yearOf(from)} to {nameOf(from + 11, 'long')} {yearOf(from + 11)}
        </h2>
        <button type="button" aria-label="Six months on" onClick={() => setFrom(from + 6)}>
          →
        </button>
      </div>
      <ol className="p-year">
        {months.map((m) => {
          const here = inMonth(rows, m);
          return (
            <li
              key={m}
              className={`${here.length ? '' : 'p-month-empty'} ${m === thisMonth ? 'p-month-now' : ''}`}
            >
              <h3>
                {nameOf(m, 'short')}
                <span>{m === from || m % 12 === 0 ? yearOf(m) : ''}</span>
              </h3>
              {here.map((r, n) => (
                <DatedPlate key={r.item.id} row={r} again={here[n - 1]?.days === r.days} />
              ))}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function MonthShelves({ rows }: { rows: Dated[] }) {
  const thisMonth = monthOf(new Date());
  const [past, setPast] = useState(false);
  const months = [...new Set(rows.map((r) => monthOf(dateIn(r.days))))].sort((a, b) => a - b);
  const earlier = months.filter((m) => m < thisMonth).length;
  return (
    <>
      {earlier ? (
        <button
          type="button"
          aria-expanded={past}
          onClick={() => setPast(!past)}
          className="p-textlink"
        >
          {past ? 'Hide earlier months' : `Show ${earlier} earlier months`}
        </button>
      ) : null}
      {months
        .filter((m) => past || m >= thisMonth)
        .map((m) => (
          <section key={m} className={`p-shelf ${m === thisMonth ? 'p-month-now' : ''}`}>
            <h2>
              {nameOf(m, 'long')} <span>{yearOf(m)}</span>
            </h2>
            <ul>
              {inMonth(rows, m).map((r) => (
                <li key={r.item.id}>
                  <DatedPlate row={r} />
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  );
}
