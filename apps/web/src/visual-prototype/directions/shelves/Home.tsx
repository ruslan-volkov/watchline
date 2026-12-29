// PROTOTYPE, throwaway: Shelves' Home. The Timeline as sideways shelves of posters, in the order of
// their dates: today on aubergine with its Marks written out, then what is still waiting, the next
// seven days, later, and Catch up. A date is a label over its poster; when several titles share it, one
// bracket runs over all of them and carries their number.
import { useState } from 'react';

import { type Dated, dateIn, dateText, useHome, useNav, whenText } from '../../kit';
import { byDay, type Day, EmptyHome, Months, TimelineSwitch } from '../orbit2/Home';
import { Count, MarkButton, MediaLink, Poster, ProgressDots } from '../orbit2/parts';
import { Shelf, ShelfHeading, useKeepFocus } from './parts';

const longDate = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    ...(dateIn(days).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  });
const weekdayDate = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
/** Far dates lead with the date and near ones with the distance: whichever says more. */
const dateWords = (days: number) =>
  Math.abs(days) <= 14
    ? [whenText(days), days <= 1 ? dateText(days) : weekdayDate(days)]
    : [dateText(days), days < 60 ? `in ${days} days` : `in ${Math.round(days / 30.4)} months`];

/** One title out today: big, with its Mark in words. With one or two there is room for the overview. */
function TodayCard({ row, overview }: { row: Dated; overview: boolean }) {
  const { item, line } = row;
  return (
    <li className="ks-card ks-today__card">
      <MediaLink item={item} label={`${item.title}, ${line}`} className="ks-card__link">
        <Poster item={item} />
      </MediaLink>
      <div className="ks-today__text">
        <p className="ks-today__title">{item.title}</p>
        <p className="ks-card__line">{line}</p>
        {overview ? <p className="ks-today__overview">{item.overview}</p> : null}
        {item.kind === 'Series' ? <ProgressDots item={item} /> : null}
        <MarkButton item={item} as="pop" />
      </div>
    </li>
  );
}

function Today({ day }: { day: Day }) {
  const n = day.rows.length;
  return (
    <div className={`ks-today o-night ${n <= 3 ? 'is-few' : ''} ${n <= 5 ? 'is-fitting' : ''}`}>
      <Shelf
        name="Out today"
        total={n}
        heading={
          <div>
            <p className="o-accent ks-today__date">{longDate(0)}</p>
            <h1 tabIndex={-1} className="o-h1">
              Out today <Count>{n}</Count>
            </h1>
          </div>
        }
        aside={<TimelineSwitch />}
      >
        <ul className="ks-cards">
          {day.rows.map((row) => (
            <TodayCard key={row.item.id} row={row} overview={n <= 2} />
          ))}
        </ul>
      </Shelf>
    </div>
  );
}

function Card({ row, count = true }: { row: Dated; count?: boolean }) {
  const { item, line } = row;
  return (
    <li className="ks-card">
      <div className="ks-card__poster">
        <MediaLink item={item} label={`${item.title}, ${line}`} className="ks-card__link">
          <Poster item={item} />
        </MediaLink>
        <MarkButton item={item} as="round" />
      </div>
      <p className="ks-card__title">{item.title}</p>
      <p className="ks-card__line">{line}</p>
      {item.entry?.status === 'watching' ? <ProgressDots item={item} count={count} /> : null}
    </li>
  );
}

/** A date and everything on it, by name. */
function DateGroup({ day }: { day: Day }) {
  const n = day.rows.length;
  const [first, second] = dateWords(day.days);
  return (
    <li className={`ks-day ${n > 1 ? 'is-many' : ''}`}>
      <h3 className="o-sr">
        {longDate(day.days)}
        {n > 1 ? `, ${n} releases` : ''}
      </h3>
      <div aria-hidden="true" className="ks-day__head">
        <p className="ks-day__label">
          <span className="o-chip">
            {first}
            {n > 1 ? <b>{n}</b> : null}
          </span>
          {second}
        </p>
      </div>
      <ul className="ks-cards">
        {day.rows.map((row) => (
          <Card key={row.item.id} row={row} />
        ))}
      </ul>
    </li>
  );
}

function DateShelf({ name, days, tone }: { name: string; days: Day[]; tone?: 'fade' | 'mid' }) {
  const n = days.reduce((sum, day) => sum + day.rows.length, 0);
  if (!n) return null;
  return (
    <Shelf
      key={name}
      name={name}
      total={n}
      heading={<ShelfHeading name={name} count={n} tone={tone} />}
    >
      <ol className="ks-days">
        {days.map((day) => (
          <DateGroup key={day.days} day={day} />
        ))}
      </ol>
    </Shelf>
  );
}

function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <Shelf
      name="Catch up"
      total={rows.length}
      className={`ks-catch ${all ? 'is-all' : ''}`}
      heading={
        <div className="ks-catch__heading">
          <ShelfHeading name="Catch up" count={rows.length} tone="raspberry" />
          <p className="o-quiet">Out for a while, still waiting for you.</p>
        </div>
      }
      aside={
        rows.length > 4 ? (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className="o-btn ks-all"
          >
            {all ? 'Show fewer' : 'Show all'}
          </button>
        ) : null
      }
    >
      <ul className="ks-cards">
        {rows.map((row) => (
          <Card key={row.item.id} row={row} count={false} />
        ))}
      </ul>
    </Shelf>
  );
}

function Timeline() {
  const { catchUp, timeline } = useHome();
  const page = useKeepFocus();
  const days = byDay(timeline);
  const today = days.find((day) => day.days === 0);
  return (
    <div ref={page}>
      {today ? (
        <Today day={today} />
      ) : (
        <div className="o-pagehead">
          <div>
            <p className="o-accent">{longDate(0)}</p>
            <h1 tabIndex={-1} className="o-h1">
              Timeline
            </h1>
          </div>
          <TimelineSwitch />
        </div>
      )}
      {timeline.length ? null : (
        <p className="o-quiet">Nothing on your lists has a date near or ahead.</p>
      )}
      <div className="ks-stack">
        <DateShelf
          name="Still to watch"
          tone="mid"
          days={days.filter((day) => day.days < 0).reverse()}
        />
        <DateShelf name="Next 7 days" days={days.filter((day) => day.days > 0 && day.days <= 7)} />
        <DateShelf name="Later" days={days.filter((day) => day.days > 7)} />
        <CatchUp rows={catchUp} />
      </div>
    </div>
  );
}

export function Home() {
  const { isEmpty } = useHome();
  const { q } = useNav();
  if (isEmpty) return <EmptyHome />;
  return q.view === 'month' ? <Months /> : <Timeline />;
}
