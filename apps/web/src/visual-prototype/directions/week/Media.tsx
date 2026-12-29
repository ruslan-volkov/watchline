// PROTOTYPE, throwaway: Week's Media page. Matinee's layout, kept: the poster and the entry are one
// sticky column on the left; title, facts, overview and folding Seasons on the right. Here an Episode
// is a dot: a row of them on each Season's head, and round checkboxes inside.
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
import { hue, Icon, MarkButton, markable, Poster, Progress, Stars, StatusMenu } from './parts';

function Entry({ item }: { item: Item }) {
  const { setStatus, togglePaused, remove } = useEntry(item);
  const [notes, setNotes] = useState(false);
  const { entry } = item;
  if (!entry) {
    const others: Status[] = ['watching', 'completed', 'dropped'];
    return (
      <div className="wk-entry">
        <h2 className="wk-h3">Not on your lists yet</h2>
        <button
          type="button"
          className="wk-btn wk-btn-ink wk-btn-block"
          onClick={() => setStatus('plan_to_watch')}
        >
          <Icon name="plus" />
          Add to Plan to watch
        </button>
        <div className="wk-entry-or">
          <span>or add it as</span>
          {others.map((s) => (
            <button
              key={s}
              type="button"
              disabled={s === 'completed' && !canComplete(item)}
              onClick={() => setStatus(s)}
              className="wk-btn wk-btn-small"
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
    <div className="wk-entry">
      <h2 className="wk-h3">
        Your entry
        {entry.paused ? <span className="wk-tag">Paused</span> : null}
      </h2>
      <StatusMenu item={item} wide extras={false} />
      {item.seasons.length ? <Progress item={item} words /> : null}
      {next ? (
        <div className="wk-next">
          <p className="wk-next-when">
            {item.kind === 'Movie' ? 'Release' : 'Next episode'}
            <b>{next.days < -14 ? dateText(next.days) : whenText(next.days)}</b>
          </p>
          {item.kind === 'Series' && episode ? (
            <p className="wk-next-name">
              {episode.code} · {episode.name}
            </p>
          ) : null}
          {markable(item) ? <MarkButton item={item} look="full" /> : null}
        </div>
      ) : null}
      <div className="wk-rating">
        <span>Rating</span>
        <Stars item={item} />
      </div>
      {notes ? (
        <textarea
          aria-label={`Notes on ${item.title}`}
          placeholder="What did you think?"
          rows={3}
          className="wk-notes"
        />
      ) : null}
      <div className="wk-entry-actions">
        <button
          type="button"
          aria-expanded={notes}
          onClick={() => setNotes(!notes)}
          className="wk-btn wk-btn-small"
        >
          <Icon name="note" />
          Notes
        </button>
        {canPause ? (
          <button type="button" onClick={togglePaused} className="wk-btn wk-btn-small">
            <Icon name={entry.paused ? 'play' : 'pause'} />
            {entry.paused ? 'Resume' : 'Pause'}
          </button>
        ) : null}
        <button type="button" onClick={remove} className="wk-btn wk-btn-small wk-danger">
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
  const allOpen = open.size === item.seasons.length;
  return (
    <section className="wk-seasons" aria-labelledby="wk-seasons">
      <div className="wk-seasons-head">
        <h2 id="wk-seasons" className="wk-h2">
          Seasons <span className="wk-count">{item.seasons.length}</span>
        </h2>
        {item.seasons.length > 1 ? (
          <button
            type="button"
            className="wk-btn wk-btn-small"
            onClick={() => setOpen(allOpen ? new Set() : new Set(item.seasons.keys()))}
          >
            {allOpen ? 'Fold all' : 'Open all'}
          </button>
        ) : null}
      </div>
      {item.seasons.map((season, s) => {
        const start = starts[s];
        const seen = Math.min(Math.max(watched - start, 0), season.length);
        const now = !!item.entry && s === inProgress && seen < season.length;
        const isOpen = open.has(s);
        const id = `wk-season-${s}`;
        return (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
            key={s}
            className={`wk-season wk-hue ${isOpen ? 'wk-season-open' : ''}`}
            style={hue(s / Math.max(item.seasons.length - 1, 1))}
          >
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => flip(s)}
              >
                <span
                  aria-hidden="true"
                  className={`wk-season-number ${seen ? 'wk-season-begun' : ''}`}
                >
                  {seen === season.length ? <Icon name="check" /> : s + 1}
                </span>
                <span className="wk-season-name">
                  Season {s + 1}
                  <small>
                    {seen} of {season.length} watched{now ? ' · in progress' : ''}
                  </small>
                </span>
                <span aria-hidden="true" className="wk-season-dots">
                  {season.map((name, e) => (
                    <i
                      // biome-ignore lint/suspicious/noArrayIndexKey: an Episode is its number
                      key={`${e}-${name}`}
                      className={e < seen ? 'wk-seen' : now && e === seen ? 'wk-upnext' : ''}
                    />
                  ))}
                </span>
                <Icon name="down" className="wk-season-arrow" />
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
                    <li key={`${e}-${name}`} className={isNext ? 'wk-episode-next' : ''}>
                      <label>
                        <input
                          type="checkbox"
                          aria-label={`Watched S${s + 1} E${e + 1}, ${name}`}
                          checked={index < watched}
                          disabled={!isAired(item, index)}
                          onChange={() => checkEpisode(index)}
                        />
                        <span className="wk-episode-number">{e + 1}</span>
                        <span className="wk-episode-name">
                          {name}
                          {isNext ? <span className="wk-tag wk-tag-out">Next</span> : null}
                        </span>
                        <span className="wk-episode-date">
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
    <div className="wk-media">
      <div className="wk-media-head">
        <p className="wk-media-kind">{kind}</p>
        <h1 className="wk-display">{item.title}</h1>
        <ul className="wk-facts">
          {[...rest, ...item.genres.slice(0, 3)].map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
        <p className="wk-overview">{item.overview || 'No synopsis.'}</p>
      </div>
      <aside className="wk-ticket" aria-label="Your entry">
        <div className="wk-ticket-art">
          <Poster item={item} />
        </div>
        <Entry item={item} />
      </aside>
      {item.seasons.length ? <Seasons item={item} /> : null}
    </div>
  );
}
