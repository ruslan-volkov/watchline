// PROTOTYPE, throwaway: B "Marquee". Media: the poster fills the house (blurred, washed in
// aubergine), the entry's controls sit in the hero, and the Seasons are tabs.
import { type KeyboardEvent, useRef, useState } from 'react';

import {
  airsIn,
  dateText,
  episodeAt,
  facts,
  isAired,
  type Item,
  nextUp,
  total,
  useEntry,
  useMediaItem,
  whenText,
} from '../../kit';
import { canMark, Icon, MarkButton, Poster, Progress, Stars, StatusSelect } from './parts';

/** The entry: Status and Mark, then a stub of three (what is next, Progress, Rating), then the rest. */
function Entry({ item }: { item: Item }) {
  const { togglePaused, remove } = useEntry(item);
  const [notes, setNotes] = useState<string | null>(null);
  const { entry } = item;
  if (!entry)
    return (
      <div className="mq-entry">
        <div className="mq-entry-top">
          <StatusSelect item={item} add="Add to my lists" size="big" />
          <p className="mq-entry-hint">Not on your lists yet.</p>
        </div>
      </div>
    );
  const next = nextUp(item);
  const episode = episodeAt(item, entry.watched);
  const canPause = entry.status === 'watching' || entry.status === 'plan_to_watch';
  return (
    <div className="mq-entry">
      <div className="mq-entry-top">
        <StatusSelect item={item} size="big" />
        <MarkButton item={item} />
        {entry.paused ? <span className="mq-chip mq-chip-inline">Paused</span> : null}
      </div>
      <dl className="mq-stub">
        <div>
          <dt className="mq-label">{item.kind === 'Movie' ? 'Release' : 'Next episode'}</dt>
          <dd>
            {item.kind === 'Movie' ? (
              <strong>{dateText(item.outIn ?? 0)}</strong>
            ) : episode ? (
              <strong>
                {episode.code} · {episode.name}
              </strong>
            ) : (
              <strong>Up to date</strong>
            )}
            {next && (item.kind === 'Series' || next.days > -15) ? (
              <span className={canMark(item) ? 'mq-stub-out' : ''}>
                {next.days < -14 ? dateText(next.days) : whenText(next.days)}
              </span>
            ) : null}
          </dd>
        </div>
        {total(item) ? (
          <div>
            <dt className="mq-label">Progress</dt>
            <dd>
              <strong>
                {entry.watched} of {total(item)} episodes
              </strong>
              <Progress item={item} bare />
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="mq-label">Your rating</dt>
          <dd>
            <Stars item={item} edit />
          </dd>
        </div>
      </dl>
      <div className="mq-entry-rest">
        <button
          type="button"
          className="mq-btn"
          aria-expanded={notes !== null}
          onClick={() => setNotes(notes === null ? '' : null)}
        >
          <Icon name="note" />
          {notes === null ? 'Add notes' : 'Close notes'}
        </button>
        {canPause ? (
          <button type="button" className="mq-btn" onClick={togglePaused}>
            <Icon name={entry.paused ? 'play' : 'pause'} />
            {entry.paused ? 'Resume' : 'Pause'}
          </button>
        ) : null}
        <button type="button" className="mq-btn" onClick={remove}>
          <Icon name="trash" />
          Remove
        </button>
      </div>
      {notes !== null ? (
        <textarea
          className="mq-notes"
          aria-label={`Your notes on ${item.title}`}
          placeholder="Only you see your notes."
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      ) : null}
    </div>
  );
}

/** One Season at a time. Each tab carries its Season's bulbs: lit when watched, raspberry for the one that is out. */
function Seasons({ item }: { item: Item }) {
  const watched = item.entry?.watched ?? 0;
  const starts = item.seasons.map((_, s) => item.seasons.slice(0, s).flat().length);
  const current = Math.max(
    0,
    starts.findLastIndex((start) => start <= Math.min(watched, total(item) - 1)),
  );
  const [shown, setShown] = useState(current);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const season = item.seasons[shown] ?? [];
  const start = starts[shown] ?? 0;
  const onKey = (event: KeyboardEvent) => {
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    // The switcher around the prototype also listens to the arrows.
    event.stopPropagation();
    const next = (shown + by + item.seasons.length) % item.seasons.length;
    setShown(next);
    tabs.current[next]?.focus();
  };
  return (
    <section className="mq-wrap mq-seasons" aria-labelledby="mq-episodes">
      <h2 className="mq-h2" id="mq-episodes">
        Episodes
      </h2>
      {/* biome-ignore lint/a11y/useSemanticElements: the tabs pattern has no element of its own */}
      <div role="tablist" aria-label="Seasons" className="mq-season-tabs" onKeyDown={onKey}>
        {item.seasons.map((episodes, s) => {
          const done = Math.max(0, Math.min(episodes.length, watched - starts[s]));
          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
              key={s}
              ref={(node) => {
                tabs.current[s] = node;
              }}
              type="button"
              role="tab"
              id={`mq-season-tab-${s}`}
              aria-selected={shown === s}
              aria-controls="mq-season-panel"
              tabIndex={shown === s ? 0 : -1}
              onClick={() => setShown(s)}
              className="mq-season-tab"
            >
              <span className="mq-season-name">Season {s + 1}</span>
              <span className="mq-season-count">
                {done}
                <span aria-hidden="true">/</span>
                <span className="mq-sr"> of </span>
                {episodes.length}
                <span className="mq-sr"> watched</span>
              </span>
              <span className="mq-season-bulbs" aria-hidden="true">
                {episodes.map((name, e) => (
                  <i
                    key={`${e}-${name}`}
                    className={
                      e < done
                        ? 'is-lit'
                        : item.entry && starts[s] + e === watched && isAired(item, watched)
                          ? 'is-out'
                          : undefined
                    }
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id="mq-season-panel"
        aria-labelledby={`mq-season-tab-${shown}`}
        className="mq-season-panel"
      >
        <ol className="mq-episodes">
          {season.map((name, e) => {
            const index = start + e;
            const aired = isAired(item, index);
            const isNext = !!item.entry && index === watched;
            return (
              <li
                key={`${e}-${name}`}
                className={`mq-episode ${aired ? '' : 'mq-episode-later'} ${isNext ? 'mq-episode-next' : ''}`}
              >
                <EpisodeCheck item={item} index={index} />
                <span className="mq-episode-number" aria-hidden="true">
                  {e + 1}
                </span>
                <span className="mq-episode-name">
                  {name}
                  {isNext ? (
                    <span className={`mq-chip mq-chip-inline ${aired ? 'mq-chip-out' : ''}`}>
                      {aired ? 'Out now' : 'Next'}
                    </span>
                  ) : null}
                </span>
                <span className="mq-episode-date">
                  {aired ? dateText(airsIn(item, index)) : whenText(airsIn(item, index))}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function EpisodeCheck({ item, index }: { item: Item; index: number }) {
  const { checkEpisode } = useEntry(item);
  return (
    <input
      type="checkbox"
      className="mq-check"
      aria-label={`Watched ${episodeAt(item, index)?.code}`}
      checked={index < (item.entry?.watched ?? 0)}
      disabled={!isAired(item, index)}
      onChange={() => checkEpisode(index)}
    />
  );
}

export function Media() {
  const item = useMediaItem();
  const long = item.title.length > 24;
  return (
    <>
      <section className="mq-night mq-hero mq-media">
        {item.poster ? <img className="mq-hero-bg" src={item.poster} alt="" /> : null}
        <div className="mq-wrap mq-media-grid">
          <div className="mq-media-art">
            <Poster item={item} glow />
          </div>
          <div className="mq-media-body">
            <p className="mq-label mq-billing">
              {facts(item).map((fact, n) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the facts never reorder
                <span key={n}>{fact}</span>
              ))}
            </p>
            <h1 className={`mq-media-title ${long ? 'mq-media-title-long' : ''}`}>{item.title}</h1>
            {item.genres.length ? <p className="mq-genres">{item.genres.join(' · ')}</p> : null}
            <p className="mq-overview">{item.overview || 'No synopsis.'}</p>
            <Entry item={item} />
          </div>
        </div>
      </section>
      {item.seasons.length ? <Seasons item={item} /> : null}
    </>
  );
}
