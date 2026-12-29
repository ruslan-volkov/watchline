// PROTOTYPE, throwaway: Home of the "programme" direction. Days in the margin, titles beside them.
import { useState } from 'react';

import { type Dated, dateIn, searchTitles, useHome, useItems, useNav, whenText } from '../../kit';
import { MonthShelves, YearLine } from './Months';
import {
  Choice,
  dayNumber,
  Leader,
  Line,
  longDate,
  MarkButton,
  MediaLink,
  monthName,
  Plate,
  Progress,
  weekday,
} from './parts';
import { Listing } from './Search';

const byDay = (rows: Dated[]) =>
  [...new Set(rows.map((r) => r.days))].map((days) => ({
    days,
    rows: rows.filter((r) => r.days === days),
  }));

function Head({ title }: { title: string }) {
  const { q, set } = useNav();
  return (
    <header className="p-pagehead">
      <h1 className="p-house">{title}</h1>
      <Choice
        label="Timeline as"
        options={{ list: 'List', month: 'Month' }}
        value={q.view === 'month' ? 'month' : 'list'}
        pick={(view) => set({ view })}
      />
    </header>
  );
}

function DayMargin({ days }: { days: number }) {
  return (
    <p className="p-day">
      <span className="p-hidden">
        {weekday(days)}, {longDate(days)}
      </span>
      <span aria-hidden="true" className="p-day-number">
        {dayNumber(days)}
      </span>
      <span aria-hidden="true" className="p-day-name">
        {weekday(days)}
      </span>
      <span className="p-day-when">{whenText(days)}</span>
    </p>
  );
}

function OutNow({ rows, next }: { rows: Dated[]; next?: Dated }) {
  const days = byDay(rows);
  const today = days.some((d) => d.days === 0);
  return (
    <section>
      <h2 className="p-rubric">Out now</h2>
      {today ? null : (
        <div className="p-dayrow p-today">
          <DayMargin days={0} />
          <p className="p-standfirst">
            Nothing new today.
            {next ? (
              <>
                {' '}
                Next is <MediaLink item={next.item} />, {whenText(next.days).toLowerCase()}.
              </>
            ) : null}
          </p>
        </div>
      )}
      {days.map(({ days: n, rows: here }) => (
        <div key={n} className={`p-dayrow ${n === 0 ? 'p-today' : ''}`}>
          <DayMargin days={n} />
          <ul>
            {here.map((d) => (
              <li key={d.item.id} className="p-showing">
                <div className="p-showing-text">
                  <h3>
                    <MediaLink item={d.item} />
                  </h3>
                  <Line d={d} />
                  <div className="p-showing-act">
                    <MarkButton item={d.item} solid={n === 0} />
                    {d.item.kind === 'Series' ? <Progress item={d.item} /> : null}
                  </div>
                </div>
                <Plate item={d.item} days={d.days} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function ComingUp({ rows }: { rows: Dated[] }) {
  const key = (d: Dated) => `${monthName(d.days)} ${dateIn(d.days).getFullYear()}`;
  const months = [...new Set(rows.map(key))];
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="p-rubric">Coming up</h2>
      {months.map((month) => {
        const [name, year] = month.split(' ');
        return (
          <div key={month} className="p-dayrow p-monthrow">
            <h3 className="p-monthname">
              {name} <span>{year}</span>
            </h3>
            <ul>
              {rows
                .filter((d) => key(d) === month)
                .map((d) => (
                  <li key={d.item.id}>
                    <MediaLink item={d.item} className="p-ahead">
                      <span className="p-ahead-day">{dayNumber(d.days)}</span>
                      <span className="p-ahead-title">
                        {d.item.title}
                        {'\u2002'}
                        <Line d={d} />
                      </span>
                      <Leader />
                      <span className="p-ahead-when">{whenText(d.days)}</span>
                    </MediaLink>
                  </li>
                ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <aside aria-labelledby="p-catchup" className="p-catchup">
      <h2 id="p-catchup" className="p-rubric">
        Catch up <span className="p-figures">{rows.length}</span>
      </h2>
      <ul>
        {rows.slice(0, all ? undefined : 5).map((d) => (
          <li key={d.item.id}>
            <div>
              <h3>
                <MediaLink item={d.item} />
              </h3>
              <Line d={d} />
            </div>
            <MarkButton item={d.item} />
          </li>
        ))}
      </ul>
      {rows.length > 5 ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="p-textlink"
        >
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </aside>
  );
}

export function Home() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const items = useItems();
  const { q } = useNav();
  if (isEmpty)
    return (
      <>
        <header className="p-opening">
          <h1 className="p-headline">Nothing on your programme yet</h1>
          <p className="p-standfirst">
            Add something you’re watching, and this page lists what is out and what comes next.
          </p>
        </header>
        <h2 className="p-rubric">Trending this week</h2>
        <Listing items={searchTitles(items, '')} ranked />
      </>
    );
  if (q.view === 'month')
    return (
      <>
        <Head title="Timeline" />
        <div className="p-only-wide">
          <YearLine rows={dated} />
        </div>
        <div className="p-only-narrow">
          <MonthShelves rows={dated} />
        </div>
      </>
    );
  return (
    <>
      <Head title="Timeline" />
      <div className="p-home">
        <div>
          <OutNow
            rows={timeline.filter((d) => d.days <= 0).reverse()}
            next={timeline.find((d) => d.days > 0)}
          />
          <ComingUp rows={timeline.filter((d) => d.days > 0)} />
        </div>
        <CatchUp rows={catchUp} />
      </div>
    </>
  );
}
