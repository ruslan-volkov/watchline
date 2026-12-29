// PROTOTYPE, throwaway: Board's Home. Time runs left to right as four columns: Catch up (what is
// older than 14 days), Out now (today and the last 14 days), This week (the next 7 days) and Later.
// A column is a stack of small cards grouped under their date; a date several titles share is
// written once, with its count, and its cards are joined into one block. Today's block wears the
// yellow. Marking today's Episode moves the Series one column to the right.
import { type ReactNode, useState } from 'react';

import { type Dated, dateIn, useHome, useNav, whenText } from '../../kit';
import { byDay, type Day, EmptyHome, Months, TimelineSwitch } from '../orbit2/Home';
import { Count, fade, MarkButton, MediaLink, Poster, ProgressDots, vars } from '../orbit2/parts';
import { useMedia } from './parts';

/** The dates "Later" shows before it folds, and the titles "Catch up" shows. */
const mostDates = 6;
const mostBehind = 5;

/** "Sat, Dec 26", or "Dec 17, 2027" once the year is no longer obvious. */
const dateOf = (days: number) =>
  dateIn(days).toLocaleDateString(
    'en-US',
    Math.abs(days) > 300
      ? { month: 'short', day: 'numeric', year: 'numeric' }
      : { weekday: 'short', month: 'short', day: 'numeric' },
  );
const titles = (n: number) => `${n} title${n > 1 ? 's' : ''}`;

/** One title: the poster, its name, the Episode line and, when it is out, its Progress and Mark. */
function Card({ row, out = false, bare = false }: { row: Dated; out?: boolean; bare?: boolean }) {
  return (
    <li className={`lb-card ${out ? '' : 'lb-card--small'} ${bare ? 'lb-card--bare' : ''}`}>
      <MediaLink item={row.item} className="lb-card__main">
        <Poster item={row.item} small />
        <span className="lb-card__text">
          <span className="lb-card__title">{row.item.title}</span>
          <span className="lb-card__sub">{row.line}</span>
          {out && !bare && row.item.kind === 'Series' ? <ProgressDots item={row.item} /> : null}
        </span>
      </MediaLink>
      {out ? <MarkButton item={row.item} as="round" /> : null}
    </li>
  );
}

/** A date and everything on it, as one block. `t` places the date on the fade. */
function Group({ day, out = false, t }: { day: Day; out?: boolean; t: number }) {
  const n = day.rows.length;
  const today = day.days === 0;
  return (
    <li className={`lb-group ${today ? 'is-today' : ''}`}>
      <h3 className="lb-group__date">
        {today ? null : (
          <i
            aria-hidden="true"
            className="lb-group__dot o-bright"
            style={vars({ '--c': fade(t) })}
          />
        )}
        <span className="lb-group__day">{today ? 'Today' : dateOf(day.days)}</span>
        <span className="lb-group__rel">{today ? dateOf(0) : whenText(day.days)}</span>
        {n > 1 ? <span className="lb-group__n">{titles(n)}</span> : null}
      </h3>
      <ul className="lb-cards">
        {day.rows.map((row) => (
          <Card key={row.item.id} row={row} out={out} />
        ))}
      </ul>
    </li>
  );
}

function Column({
  id,
  name,
  note,
  count,
  children,
}: {
  id: 'catch' | 'out' | 'week' | 'later';
  name: string;
  note: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className={`lb-col lb-col--${id}`} aria-labelledby={`lb-${id}`}>
      <header className="lb-col__head">
        <h2 id={`lb-${id}`} tabIndex={-1} className="lb-col__name">
          <i aria-hidden="true" className="lb-col__dot" />
          {name}
          <span className="lb-col__count">{count}</span>
        </h2>
        <p className="lb-col__note">{note}</p>
      </header>
      {children}
    </section>
  );
}

/** A column of dates. An empty one keeps its place on the board, with one quiet line. */
function Dates({
  days,
  out = false,
  empty,
  fold = false,
  span,
}: {
  days: Day[];
  out?: boolean;
  empty: string;
  fold?: boolean;
  /** How many days the column covers: a date's dot runs along the fade over that distance. */
  span: number;
}) {
  const [all, setAll] = useState(false);
  if (!days.length) return <p className="lb-none">{empty}</p>;
  const over = fold ? days.length - mostDates : 0;
  const shown = over > 0 && !all ? days.slice(0, mostDates) : days;
  return (
    <>
      <ol className="lb-groups">
        {shown.map((day) => (
          <Group key={day.days} day={day} out={out} t={Math.abs(day.days) / span} />
        ))}
      </ol>
      {over > 0 ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="o-btn o-btn--small lb-more"
        >
          {all ? 'Show fewer' : `Show ${over} more date${over > 1 ? 's' : ''}`}
        </button>
      ) : null}
    </>
  );
}

function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  return (
    <Column id="catch" name="Catch up" note="Out for a while, still waiting" count={rows.length}>
      <ul className="lb-cards lb-cards--bare">
        {rows.slice(0, all ? undefined : mostBehind).map((row) => (
          <Card key={row.item.id} row={row} out bare />
        ))}
      </ul>
      {rows.length > mostBehind ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="o-btn o-btn--small lb-more"
        >
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </Column>
  );
}

const jump = (id: string) => {
  const target = document.getElementById(id);
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  target?.focus({ preventScroll: true });
};

export function Home() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q } = useNav();
  // Side by side, Catch up is the leftmost column: the past. Stacked, it goes last: it is secondary.
  const sideBySide = useMedia('(min-width: 1080px)');
  if (isEmpty) return <EmptyHome />;
  if (q.view === 'month') return <Months />;

  const out = timeline.filter((d) => d.days <= 0);
  const week = timeline.filter((d) => d.days > 0 && d.days <= 7);
  const later = timeline.filter((d) => d.days > 7);
  const behind = catchUp.length ? <CatchUp key="catch" rows={catchUp} /> : null;
  const columns = [
    <Column key="out" id="out" name="Out now" note="Today and the last 14 days" count={out.length}>
      <Dates days={byDay(out).reverse()} out span={14} empty="Nothing new right now." />
    </Column>,
    <Column key="week" id="week" name="This week" note="The next 7 days" count={week.length}>
      <Dates days={byDay(week)} span={16} empty="Nothing in the next 7 days." />
    </Column>,
    <Column key="later" id="later" name="Later" note="Everything after that" count={later.length}>
      <Dates days={byDay(later)} span={180} fold empty="Nothing with a later date yet." />
    </Column>,
  ];
  const sections: [string, string, number][] = [
    ['lb-out', 'Out now', out.length],
    ['lb-week', 'This week', week.length],
    ['lb-later', 'Later', later.length],
    ...(catchUp.length
      ? [['lb-catch', 'Catch up', catchUp.length] as [string, string, number]]
      : []),
  ];
  return (
    <>
      <div className="o-pagehead lb-head">
        <div>
          <p className="o-accent">
            {dateIn(0).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
          <h1 className="o-h1">
            Timeline <Count>{dated.length}</Count>
          </h1>
        </div>
        <TimelineSwitch />
      </div>
      <nav aria-label="Jump to" className="lb-jump">
        {sections.map(([id, name, count]) => (
          <button key={id} type="button" onClick={() => jump(id)} className="lb-jump__link">
            {name}
            <b>{count}</b>
          </button>
        ))}
      </nav>
      <div className={`lb-board lb-board--home ${behind ? '' : 'is-three'}`}>
        {sideBySide ? [behind, ...columns] : [...columns, behind]}
      </div>
    </>
  );
}
