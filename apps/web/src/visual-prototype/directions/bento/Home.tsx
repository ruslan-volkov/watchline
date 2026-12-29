// PROTOTYPE, throwaway: Bento's Home. A dashboard of tiles on a grid of three columns, each tile one
// job and as tall as what it holds. The left two columns are the Timeline: "Today" (the one
// aubergine tile, every title out today as an equal entry), then "Still to watch" beside "Next 7
// days", then "Later" as a strip of posters under their dates. The right column is the rest:
// "Library" (the four counters, and the way to Lists), "Catch up" and "From friends".
// The page reads in that order, for the eye, the keyboard and a screen reader alike.
import { useState } from 'react';

import {
  counters,
  type Dated,
  dateIn,
  episodeAt,
  type Item,
  navCounts,
  nextUp,
  useEntry,
  useHome,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import { byDay, type Day, EmptyHome, Months, TimelineSwitch } from '../orbit2/Home';
import {
  fade,
  Heading,
  Icon,
  MarkButton,
  MediaLink,
  Poster,
  ProgressDots,
  vars,
} from '../orbit2/parts';

const longDate = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const weekday = (days: number) => dateIn(days).toLocaleDateString('en-US', { weekday: 'long' });
const monthDay = (days: number, month: 'short' | 'long' = 'short') =>
  dateIn(days).toLocaleDateString('en-US', { month, day: 'numeric' });
const titles = (n: number) => `${n} title${n > 1 ? 's' : ''}`;

/**
 * How many entries "Today" sets side by side in its full width: one, two or three stay on one row,
 * four go two and two, and from five on they fill rows of three. Every entry is the same size.
 */
const across = (n: number) => (n <= 3 ? Math.max(n, 1) : n === 4 ? 2 : 3);

/**
 * Orbit II's Mark pill with one word on it, for a Movie too: three tickets share Today's width, and
 * "Mark watched" is wider than a ticket's text. A screen reader still hears what it marks.
 */
function TicketMark({ item }: { item: Item }) {
  const { mark } = useEntry(item);
  const next = nextUp(item);
  const { entry } = item;
  if (!entry || !next || next.days > 0 || entry.status === 'completed') return null;
  const label =
    item.kind === 'Movie'
      ? `Mark ${item.title} as watched`
      : `Mark ${item.title} ${episodeAt(item, entry.watched)?.code}`;
  return (
    <button type="button" onClick={mark} aria-label={label} className="o-btn o-btn--mark">
      <span className="o-btn__dot">
        <Icon name="check" />
      </span>
      Mark
    </button>
  );
}

/** One title out today: poster, title, Episode line, Progress and its own Mark. */
function Ticket({ row }: { row: Dated }) {
  return (
    <li className="nb-ticket">
      <span className="nb-ticket__poster">
        <Poster item={row.item} />
      </span>
      <div className="nb-ticket__text">
        <MediaLink item={row.item} className="nb-ticket__title">
          <span>{row.item.title}</span>
        </MediaLink>
        <p className="nb-ticket__line">{row.line}</p>
        <TicketMark item={row.item} />
      </div>
      {row.item.kind === 'Series' ? (
        <p className="nb-ticket__progress">
          <ProgressDots item={row.item} />
        </p>
      ) : null}
    </li>
  );
}

function Today({ rows, next }: { rows: Dated[]; next: Day | undefined }) {
  const n = rows.length;
  return (
    <section className="nb-tile nb-tile--today o-night" aria-labelledby="nb-today">
      <div className="nb-tile__head nb-tile__head--row">
        <Heading id="nb-today" count={n || undefined}>
          Today
        </Heading>
        <p className="nb-tile__note">{longDate(0)}</p>
      </div>
      {n ? (
        <ul
          className="nb-tickets"
          style={vars({ '--across': across(n), '--across-mid': Math.min(across(n), 2) })}
        >
          {rows.map((row) => (
            <Ticket key={row.item.id} row={row} />
          ))}
        </ul>
      ) : (
        <p className="nb-none">
          Nothing is out today.
          {next
            ? ` Next: ${next.rows.map((d) => d.item.title).join(', ')}, ${whenText(next.days).toLowerCase()}.`
            : ''}
        </p>
      )}
    </section>
  );
}

/** A title on one line of a tile: small poster, title, what it is and, once out, Progress and Mark. */
function Line({ row, out = false }: { row: Dated; out?: boolean }) {
  return (
    <li className="nb-line">
      <MediaLink item={row.item} className="o-row__main">
        <Poster item={row.item} small />
        <span className="o-row__text">
          <span className="o-row__title">{row.item.title}</span>
          <span className="o-row__sub">{row.line}</span>
        </span>
      </MediaLink>
      {out ? <MarkButton item={row.item} as="round" /> : null}
      {out && row.item.kind === 'Series' ? (
        <p className="nb-line__dots">
          <ProgressDots item={row.item} />
        </p>
      ) : null}
    </li>
  );
}

/** Dates down a tile, each written once: its day in a bead, its weekday, and how many share it. */
function Agenda({ days, out = false }: { days: Day[]; out?: boolean }) {
  return (
    <ol className="nb-agenda">
      {days.map((day) => (
        <li key={day.days}>
          <h3 className="nb-agenda__date">
            <span aria-hidden="true" className="o-bead nb-bead">
              <b>{dateIn(day.days).getDate()}</b>
            </span>
            <span className="o-sr">{monthDay(day.days, 'long')}, </span>
            <span className="nb-agenda__day">{weekday(day.days)}</span>
            <span className="nb-agenda__when">{whenText(day.days)}</span>
            {day.rows.length > 1 ? (
              <span className="o-chip nb-agenda__count">{titles(day.rows.length)}</span>
            ) : null}
          </h3>
          <ul>
            {day.rows.map((row) => (
              <Line key={row.item.id} row={row} out={out} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function StillToWatch({ days }: { days: Day[] }) {
  const n = days.reduce((sum, day) => sum + day.rows.length, 0);
  return (
    <section className="nb-tile" aria-labelledby="nb-still">
      <div className="nb-tile__head">
        <Heading id="nb-still" count={n || undefined} tone="mid">
          Still to watch
        </Heading>
        <p className="nb-tile__note">Out in the last 14 days</p>
      </div>
      {n ? (
        <Agenda days={days} out />
      ) : (
        <p className="nb-none">Nothing from the last two weeks is waiting.</p>
      )}
    </section>
  );
}

function NextSevenDays({ days }: { days: Day[] }) {
  const n = days.reduce((sum, day) => sum + day.rows.length, 0);
  return (
    <section className="nb-tile" aria-labelledby="nb-week">
      <div className="nb-tile__head">
        <Heading id="nb-week" count={n || undefined}>
          Next 7 days
        </Heading>
        <p className="nb-tile__note">
          {monthDay(1)} to {monthDay(7)}
        </p>
      </div>
      {n ? <Agenda days={days} /> : <p className="nb-none">Nothing is out in the next 7 days.</p>}
    </section>
  );
}

/** The most titles "Later" shows before "Show all": one row of the strip on a desktop. */
const fewLater = 8;

/** The dated releases past the week: posters under their dates, a date written once for all it holds. */
function Later({ days }: { days: Day[] }) {
  const [all, setAll] = useState(false);
  const n = days.reduce((sum, day) => sum + day.rows.length, 0);
  let room = all ? n : fewLater;
  // Whole dates only: a date is never cut in two by "Show all".
  const shown = days.filter((day, index) => {
    const fits = index === 0 || day.rows.length <= room;
    room = fits ? room - day.rows.length : 0;
    return fits;
  });
  const hidden = n - shown.reduce((sum, day) => sum + day.rows.length, 0);
  return (
    <section className="nb-tile nb-tile--later" aria-labelledby="nb-later">
      <div className="nb-tile__head nb-tile__head--row">
        <Heading id="nb-later" count={n || undefined}>
          Later
        </Heading>
        <p className="nb-tile__note">The next dates on your lists</p>
      </div>
      {n ? (
        <ol className="nb-strip">
          {shown.map((day) => (
            <li key={day.days} className="nb-strip__day">
              <h3 className="nb-strip__date">
                <b>{monthDay(day.days)}</b>
                <span>
                  {whenText(day.days)}
                  {day.rows.length > 1 ? ` · ${titles(day.rows.length)}` : ''}
                </span>
              </h3>
              <ul className="nb-strip__row">
                {day.rows.map((row) => (
                  <li key={row.item.id}>
                    <MediaLink
                      item={row.item}
                      label={`${row.item.title}, ${row.line}`}
                      className="nb-strip__item"
                    >
                      <Poster item={row.item} />
                      <span className="nb-strip__title">{row.item.title}</span>
                      <span className="nb-strip__line">{row.line}</span>
                    </MediaLink>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : (
        <p className="nb-none">Nothing with a date past the week yet.</p>
      )}
      {hidden || all ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="o-btn o-btn--small nb-tile__more"
        >
          {all ? 'Show fewer' : `Show all ${n}`}
        </button>
      ) : null}
    </section>
  );
}

const fewCatchUp = 4;

function CatchUp({ rows }: { rows: Dated[] }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <section className="nb-tile nb-tile--catch" aria-labelledby="nb-catch">
      <div className="nb-tile__head">
        <Heading id="nb-catch" count={rows.length} tone="raspberry">
          Catch up
        </Heading>
        <p className="nb-tile__note">Out for a while, still waiting for you</p>
      </div>
      <ul>
        {rows.slice(0, all ? undefined : fewCatchUp).map((row) => (
          <Line key={row.item.id} row={row} out />
        ))}
      </ul>
      {rows.length > fewCatchUp ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="o-btn o-btn--small nb-tile__more"
        >
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </section>
  );
}

/** The Library's four counters. Their home is here; the tile is also the way to Lists. */
function Library() {
  const c = counters(useItems());
  const { go } = useNav();
  const stats: [string | number, string][] = [
    [c.episodes, 'Episodes'],
    [c.series, 'Series'],
    [c.movies, 'Movies'],
    [c.averageRating ? c.averageRating.toFixed(1) : '–', 'Average rating'],
  ];
  return (
    <section className="nb-tile nb-tile--library" aria-labelledby="nb-library">
      <div className="nb-tile__head nb-tile__head--row">
        <Heading id="nb-library">Library</Heading>
        <button type="button" onClick={() => go('lists')} className="o-btn o-btn--small">
          Open Lists
          <Icon name="right" />
        </button>
      </div>
      <dl className="nb-stats">
        {stats.map(([value, name], index) => (
          <div key={name} style={vars({ '--c': fade(index / 3) })}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function FromFriends() {
  const { go } = useNav();
  const pointers: [string, string, number][] = [
    ['friends', 'Friends', navCounts.friends],
    ['recommendations', 'Recommendations', navCounts.recommendations],
  ];
  return (
    <section className="nb-tile nb-tile--friends" aria-labelledby="nb-friends">
      <div className="nb-tile__head">
        <Heading id="nb-friends" tone="raspberry">
          From friends
        </Heading>
      </div>
      <ul className="nb-pointers">
        {pointers.map(([page, name, count]) => (
          <li key={page}>
            <button type="button" onClick={() => go(page)} className="nb-pointer">
              <Icon name={page} />
              <span className="nb-pointer__name">{name}</span>
              {count ? <span className="o-chip nb-pointer__count">{count} new</span> : null}
              <Icon name="right" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Home() {
  const { catchUp, timeline, isEmpty } = useHome();
  const { q } = useNav();
  if (isEmpty) return <EmptyHome />;
  if (q.view === 'month') return <Months />;
  const days = byDay(timeline);
  const ahead = days.filter((day) => day.days > 0);
  return (
    <>
      <div className="o-pagehead nb-head">
        <h1 className="o-h1">Home</h1>
        <TimelineSwitch />
      </div>
      <div className="nb-bento">
        <div className="nb-bento__timeline">
          <Today rows={days.find((day) => day.days === 0)?.rows ?? []} next={ahead.at(0)} />
          <div className="nb-bento__pair">
            <StillToWatch days={days.filter((day) => day.days < 0).reverse()} />
            <NextSevenDays days={ahead.filter((day) => day.days <= 7)} />
          </div>
          <Later days={ahead.filter((day) => day.days > 7)} />
        </div>
        <div className="nb-bento__side">
          <Library />
          <CatchUp rows={catchUp} />
          <FromFriends />
        </div>
      </div>
    </>
  );
}
