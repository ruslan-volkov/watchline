// PROTOTYPE, throwaway: Console's Media. One component for the panel beside a page, the whole page and
// a phone: its own width decides the layout.
import { useState } from 'react';

import {
  airsIn,
  dateText,
  episodeAt,
  facts,
  type Item,
  lists,
  nextUp,
  total,
  useEntry,
  useMediaItem,
  useNav,
  whenText,
} from '../kit';
import { listKey, notes, useOrder, usePlace } from './model';
import {
  AddButtons,
  aired,
  canPause,
  dayText,
  Icon,
  MarkButton,
  Poster,
  Progress,
  Star,
  StatusSelect,
} from './parts';

export function Media() {
  const item = useMediaItem();
  const { q, set } = useNav();
  const { base, q: placeQ, open, close } = usePlace();
  const order = useOrder();
  const at = order.indexOf(item.id);
  const from =
    base === 'lists'
      ? lists[listKey(placeQ)].name
      : base === 'search'
        ? 'Search'
        : base === 'home'
          ? 'Timeline'
          : 'Home';
  return (
    <>
      <div className="bar media-bar">
        <button type="button" className="back" onClick={close}>
          <Icon name="left" />
          {from}
        </button>
        {at >= 0 ? (
          <span className="walk">
            <button
              type="button"
              className="square"
              aria-label="Previous title"
              title="Previous title"
              disabled={at === 0}
              onClick={() => open(order[at - 1])}
            >
              <Icon name="prev" />
            </button>
            <button
              type="button"
              className="square"
              aria-label="Next title"
              title="Next title"
              disabled={at === order.length - 1}
              onClick={() => open(order[at + 1])}
            >
              <Icon name="next" />
            </button>
            <span>
              {at + 1} of {order.length}
            </span>
          </span>
        ) : null}
        {base === 'none' ? null : (
          <span className="panel-only">
            <button
              type="button"
              className="square"
              aria-pressed={q.wide === '1'}
              aria-label="Full width"
              title={q.wide ? 'Show beside the list' : 'Full width'}
              onClick={() => set({ wide: q.wide ? '' : '1' })}
            >
              <Icon name={q.wide ? 'shrink' : 'expand'} />
            </button>
            <button
              type="button"
              className="square"
              aria-label="Close"
              title="Close (Esc)"
              onClick={close}
            >
              <Icon name="close" />
            </button>
          </span>
        )}
      </div>
      <article key={item.id} className="media">
        <Poster item={item} />
        <header>
          <h1>{item.title}</h1>
          <p className="facts">{facts(item).join(' · ')}</p>
          <p className="facts">{item.genres.join(', ')}</p>
          {item.entry ? (
            <div className="actions">
              <MarkButton item={item} primary />
            </div>
          ) : (
            <AddButtons item={item} />
          )}
        </header>
        {item.entry ? <EntryFields item={item} /> : null}
        <p className="overview">{item.overview}</p>
        {item.seasons.length ? <Seasons item={item} /> : null}
      </article>
    </>
  );
}

function EntryFields({ item }: { item: Item }) {
  const { rate, togglePaused, remove } = useEntry(item);
  const { entry } = item;
  if (!entry) return null;
  const next = entry.status === 'completed' ? null : nextUp(item);
  const rating = entry.rating ?? 0;
  return (
    <section aria-label="Your entry" className="entry">
      <dl>
        <div>
          <dt>Status</dt>
          <dd>
            <StatusSelect item={item} boxed />
            {entry.paused ? <span className="soft">Paused</span> : null}
          </dd>
        </div>
        {item.kind === 'Series' ? (
          <div>
            <dt>Progress</dt>
            <dd>
              <Progress item={item} seasons />
            </dd>
          </div>
        ) : null}
        {next ? (
          <div>
            <dt>{item.kind === 'Movie' ? 'Release' : 'Next episode'}</dt>
            <dd className="stacked">
              <span>{item.kind === 'Movie' ? dayText(next.days) : nextLine(item)}</span>
              <span className="soft">
                {item.kind === 'Movie'
                  ? next.days >= -60
                    ? whenText(next.days)
                    : 'Out'
                  : `${dayText(next.days)}${Math.abs(next.days) <= 60 ? `, ${whenText(next.days).toLowerCase()}` : ''}`}
              </span>
            </dd>
          </div>
        ) : null}
        <div>
          <dt id="rating">Rating</dt>
          <dd>
            <fieldset aria-labelledby="rating" className="stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  aria-pressed={Math.ceil(rating) === n}
                  title="Press again for half a star less"
                  onClick={() => rate(n)}
                >
                  <Star fill={rating >= n ? 1 : rating >= n - 0.5 ? 0.5 : 0} />
                </button>
              ))}
            </fieldset>
            <output className="soft">{rating ? rating.toFixed(1) : 'Not rated'}</output>
          </dd>
        </div>
        <Notes item={item} />
      </dl>
      <div className="entry-foot">
        {canPause(item) ? (
          <button type="button" className="plain" onClick={togglePaused}>
            <Icon name={entry.paused ? 'play' : 'pause'} />
            {entry.paused ? 'Resume' : 'Pause'}
          </button>
        ) : null}
        <button type="button" className="plain" onClick={remove}>
          <Icon name="trash" />
          Remove
        </button>
      </div>
    </section>
  );
}
const nextLine = (item: Item) => {
  const e = episodeAt(item, item.entry?.watched ?? 0);
  return e ? `${e.code} · ${e.name}` : null;
};

function Notes({ item }: { item: Item }) {
  const [text, setText] = useState(notes.get(item.id));
  const [writing, setWriting] = useState(false);
  return (
    <div>
      <dt>Notes</dt>
      <dd>
        {writing || text ? (
          <textarea
            // biome-ignore lint/a11y/noAutofocus: the person just pressed "Add notes"
            autoFocus={writing}
            aria-label={`Notes on ${item.title}`}
            rows={3}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              notes.set(item.id, e.target.value);
            }}
            onBlur={() => setWriting(false)}
          />
        ) : (
          <button type="button" className="plain" onClick={() => setWriting(true)}>
            <Icon name="note" />
            Add notes
          </button>
        )}
      </dd>
    </div>
  );
}

/** Folded, except the Season in progress. */
function Seasons({ item }: { item: Item }) {
  const watched = item.entry?.watched ?? 0;
  const { checkEpisode } = useEntry(item);
  const starts = item.seasons.map((_, s) => item.seasons.slice(0, s).flat().length);
  const [open, setOpen] = useState(() =>
    item.seasons.map((season, s) => watched >= starts[s] && watched < starts[s] + season.length),
  );
  return (
    <section aria-label="Seasons" className="seasons">
      {item.seasons.map((season, s) => {
        const seen = Math.min(Math.max(watched - starts[s], 0), season.length);
        const name = `Season ${s + 1}`;
        return (
          <div key={name}>
            <h2>
              <button
                type="button"
                aria-expanded={open[s]}
                onClick={() => setOpen(open.map((o, n) => (n === s ? !o : o)))}
              >
                <Icon name="right" className="fold" />
                {name}
                <span className="soft">
                  {item.entry ? `${seen}/${season.length}` : `${season.length} episodes`}
                </span>
                {item.entry && seen === season.length ? <Icon name="check" /> : null}
              </button>
            </h2>
            {open[s] ? (
              <ul>
                {season.map((episode, e) => {
                  const index = starts[s] + e;
                  const out = aired(item, index);
                  const isNext = !!item.entry && index === watched;
                  return (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the Episodes never move
                    <li key={index} data-next={isNext || undefined}>
                      <label>
                        <input
                          type="checkbox"
                          checked={index < watched}
                          disabled={!out}
                          onChange={() => checkEpisode(index)}
                        />
                        <span className="number">{e + 1}</span>
                        <span className="episode">{episode}</span>
                        {isNext ? <span className="tag">Next</span> : null}
                        <span className="soft">{dateText(airsIn(item, index))}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
      <p className="hidden-text">{total(item)} episodes in all</p>
    </section>
  );
}
