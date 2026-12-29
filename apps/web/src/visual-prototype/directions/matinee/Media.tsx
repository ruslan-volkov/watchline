// PROTOTYPE, throwaway: Matinee's Media page. The poster and the entry are one sticky column on the
// left, like a ticket; the title, the overview and the folding Seasons run on the right.
import { useState } from 'react';

import {
  airsIn,
  canComplete,
  dateText,
  episodeAt,
  facts,
  isAired,
  type Item,
  nextUp,
  type Status,
  statusNames,
  useEntry,
  useMediaItem,
  whenText,
} from '../../kit';
import { Spiral } from './Home';
import { Icon, MarkButton, markable, Poster, Progress, Stars, StatusMenu } from './parts';

function Entry({ item }: { item: Item }) {
  const { setStatus, togglePaused, remove } = useEntry(item);
  const [notes, setNotes] = useState(false);
  const { entry } = item;
  if (!entry) {
    const others: Status[] = ['watching', 'completed', 'dropped'];
    return (
      <div className="mn-entry">
        <h2 className="mn-entry-title">Not on your lists yet</h2>
        <button
          type="button"
          className="mn-btn mn-btn-primary mn-btn-lg mn-btn-block"
          onClick={() => setStatus('plan_to_watch')}
        >
          <Icon name="plus" />
          Add to Plan to watch
        </button>
        <div className="mn-entry-or">
          <span>or add it as</span>
          {others.map((s) => (
            <button
              key={s}
              type="button"
              disabled={s === 'completed' && !canComplete(item)}
              onClick={() => setStatus(s)}
              className="mn-btn mn-btn-soft mn-btn-small"
            >
              {statusNames[s]}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const next = entry.status === 'completed' ? null : nextUp(item);
  const episode = episodeAt(item, entry.watched);
  const canPause = entry.status === 'watching' || entry.status === 'plan_to_watch';
  return (
    <div className="mn-entry">
      <h2 className="mn-entry-title">
        Your entry
        {entry.paused ? <span className="mn-tag">Paused</span> : null}
      </h2>
      <StatusMenu item={item} wide extras={false} />
      {item.seasons.length ? <Progress item={item} words /> : null}
      {next ? (
        <div className="mn-next">
          <p className="mn-next-when">
            {item.kind === 'Movie' ? 'Release' : 'Next episode'}
            <span>{next.days < -14 ? dateText(next.days) : whenText(next.days)}</span>
          </p>
          {item.kind === 'Series' && episode ? (
            <p className="mn-next-name">
              {episode.code} · {episode.name}
            </p>
          ) : null}
          {markable(item) ? (
            <MarkButton item={item} look="hero" className="mn-btn-block mn-btn-mid" />
          ) : null}
        </div>
      ) : null}
      <div className="mn-rating">
        <span>Rating</span>
        <Stars item={item} />
      </div>
      {notes ? (
        <textarea
          aria-label={`Notes on ${item.title}`}
          placeholder="What did you think?"
          rows={3}
          className="mn-notes"
        />
      ) : null}
      <div className="mn-entry-actions">
        <button
          type="button"
          aria-expanded={notes}
          onClick={() => setNotes(!notes)}
          className="mn-btn mn-btn-soft mn-btn-small"
        >
          <Icon name="note" />
          Notes
        </button>
        {canPause ? (
          <button type="button" onClick={togglePaused} className="mn-btn mn-btn-soft mn-btn-small">
            <Icon name={entry.paused ? 'play' : 'pause'} />
            {entry.paused ? 'Resume' : 'Pause'}
          </button>
        ) : null}
        <button
          type="button"
          onClick={remove}
          className="mn-btn mn-btn-soft mn-btn-small mn-danger"
        >
          <Icon name="remove" />
          Remove
        </button>
      </div>
    </div>
  );
}

/** Every Season folds. The one in progress starts open. */
function Seasons({ item }: { item: Item }) {
  const { checkEpisode } = useEntry(item);
  const watched = item.entry?.watched ?? 0;
  const starts = item.seasons.map((_, s) =>
    item.seasons.slice(0, s).reduce((n, season) => n + season.length, 0),
  );
  const found = starts.findIndex((start, s) => watched < start + item.seasons[s].length);
  const inProgress = found === -1 ? item.seasons.length - 1 : found;
  const [open, setOpen] = useState(() => new Set([inProgress]));
  const flip = (s: number) => {
    const next = new Set(open);
    if (!next.delete(s)) next.add(s);
    setOpen(next);
  };
  return (
    <section className="mn-seasons" aria-labelledby="mn-seasons">
      <div className="mn-seasons-head">
        <h2 id="mn-seasons" className="mn-h2">
          Seasons <span className="mn-count">{item.seasons.length}</span>
        </h2>
        {item.seasons.length > 1 ? (
          <button
            type="button"
            className="mn-btn mn-btn-ghost mn-btn-small"
            onClick={() =>
              setOpen(open.size === item.seasons.length ? new Set() : new Set(item.seasons.keys()))
            }
          >
            {open.size === item.seasons.length ? 'Fold all' : 'Open all'}
          </button>
        ) : null}
      </div>
      {item.seasons.map((season, s) => {
        const start = starts[s];
        const seen = Math.min(Math.max(watched - start, 0), season.length);
        const state =
          seen === season.length
            ? 'done'
            : seen > 0 || (item.entry && s === inProgress)
              ? 'now'
              : 'new';
        const isOpen = open.has(s);
        const id = `mn-season-${s}`;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
          <div key={s} className={`mn-season mn-season-${state} ${isOpen ? 'mn-season-open' : ''}`}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => flip(s)}
              >
                <span className="mn-season-ring" aria-hidden="true">
                  {state === 'done' ? <Icon name="check" /> : s + 1}
                </span>
                <span className="mn-season-name">
                  Season {s + 1}
                  <small>
                    {seen} of {season.length} watched
                    {state === 'now' && item.entry ? ' · in progress' : ''}
                  </small>
                </span>
                <span aria-hidden="true" className="mn-bar mn-season-bar">
                  <span style={{ width: `${(seen / season.length) * 100}%` }} />
                </span>
                <Icon name="down" className="mn-season-arrow" />
              </button>
            </h3>
            {isOpen ? (
              <ul id={id}>
                {season.map((name, e) => {
                  const index = start + e;
                  const days = airsIn(item, index);
                  const isNext = index === watched && !!item.entry;
                  return (
                    // biome-ignore lint/suspicious/noArrayIndexKey: an Episode is its number
                    <li key={`${e}-${name}`} className={isNext ? 'mn-episode-next' : ''}>
                      <label>
                        <input
                          type="checkbox"
                          aria-label={`Watched S${s + 1} E${e + 1}, ${name}`}
                          checked={index < watched}
                          disabled={!isAired(item, index)}
                          onChange={() => checkEpisode(index)}
                        />
                        <span className="mn-episode-number">{e + 1}</span>
                        <span className="mn-episode-name">
                          {name}
                          {isNext ? <span className="mn-tag mn-tag-out">Next</span> : null}
                        </span>
                        <span className="mn-episode-date">
                          {days > 0 && days < 15 ? whenText(days) : dateText(days)}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

export function Media() {
  const item = useMediaItem();
  const [kind, ...rest] = facts(item);
  return (
    <div className={`mn-media ${item.seasons.length ? '' : 'mn-media-movie'}`}>
      <div className="mn-media-head">
        <p className="mn-kicker mn-kicker-plain">{kind}</p>
        <h1 className="mn-display mn-display-title">{item.title}</h1>
        <ul className="mn-facts">
          {rest.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
          {item.genres.slice(0, 3).map((genre) => (
            <li key={genre} className="mn-fact-genre">
              {genre}
            </li>
          ))}
        </ul>
        <p className="mn-overview">{item.overview || 'No synopsis.'}</p>
      </div>
      <aside className="mn-ticket" aria-label="Your entry">
        <div className="mn-ticket-art">
          <Spiral className="mn-hero-spiral" />
          <Poster item={item} />
        </div>
        <Entry item={item} />
      </aside>
      {item.seasons.length ? <Seasons item={item} /> : null}
    </div>
  );
}
