// PROTOTYPE, throwaway: Orbit II's Media page, laid out as Matinee's (the person's choice): the
// poster and the entry are one sticky column on the left; the title, the facts, the overview and the
// folding Seasons run on the right. Drawn with Orbit's parts: an Episode's checkbox is a dot, a
// Season's Progress is a run of dots.
import { useState } from 'react';

import {
  airsIn,
  dateText,
  episodeAt,
  facts,
  isAired,
  type Item,
  Mark,
  nextUp,
  statusNames,
  total,
  useEntry,
  useItems,
  useMediaItem,
  whenText,
} from '../../kit';
import {
  Count,
  fade,
  Icon,
  MarkButton,
  MediaLink,
  Poster,
  ProgressDots,
  RatingEdit,
  StatusSelect,
  vars,
} from './parts';

function Entry({ item }: { item: Item }) {
  const { remove, togglePaused } = useEntry(item);
  const [notes, setNotes] = useState(false);
  const { entry } = item;
  if (!entry)
    return (
      <div className="o-entry">
        <h2 className="o-accent o-entry__eyebrow">Not on your lists</h2>
        <StatusSelect item={item} wide add="Add to my lists" />
        <p className="o-quiet">
          Pick a Status and it joins your lists. You can change it any time.
        </p>
      </div>
    );
  const next = entry.status === 'completed' ? null : nextUp(item);
  const episode = episodeAt(item, entry.watched);
  const all = total(item);
  return (
    <div className="o-entry">
      <h2 className="o-accent o-entry__eyebrow">
        Your entry{entry.paused ? <span className="o-chip">Paused</span> : null}
      </h2>
      <StatusSelect item={item} wide />
      {all ? (
        <div className="o-entry__progress">
          <p className="o-entry__big">
            <b>{entry.watched}</b> of {all} episodes
          </p>
          <ProgressDots item={item} count={false} />
        </div>
      ) : null}
      {next ? (
        <div className="o-next">
          <p className="o-next__when">
            {item.kind === 'Movie' ? 'Release' : 'Next episode'}
            <span>{next.days < -14 ? dateText(next.days) : whenText(next.days)}</span>
          </p>
          {item.kind === 'Series' && episode ? (
            <p className="o-next__name">
              {episode.code} · {episode.name}
            </p>
          ) : null}
          <MarkButton item={item} as="pop" />
        </div>
      ) : null}
      <RatingEdit item={item} />
      {notes ? (
        <textarea
          aria-label={`Notes on ${item.title}`}
          placeholder="What did you think?"
          rows={3}
          className="o-notes"
        />
      ) : null}
      <div className="o-entry__acts">
        <button
          type="button"
          aria-expanded={notes}
          onClick={() => setNotes(!notes)}
          className="o-btn o-btn--small"
        >
          <Icon name="notes" />
          Notes
        </button>
        {entry.status === 'watching' || entry.status === 'plan_to_watch' ? (
          <button type="button" onClick={togglePaused} className="o-btn o-btn--small">
            <Icon name={entry.paused ? 'play' : 'pause'} />
            {entry.paused ? 'Resume' : 'Pause'}
          </button>
        ) : null}
        <button type="button" onClick={remove} className="o-btn o-btn--small">
          <Icon name="remove" className="o-icon--remove" />
          Remove
        </button>
      </div>
    </div>
  );
}

/** Every Season folds. The one in progress starts open. */
function Seasons({ item }: { item: Item }) {
  const { checkEpisode } = useEntry(item);
  const all = total(item);
  const watched = item.entry?.watched ?? 0;
  const starts = item.seasons.map((_, s) => item.seasons.slice(0, s).flat().length);
  const found = starts.findIndex((start, s) => watched < start + item.seasons[s].length);
  const inProgress = found === -1 ? item.seasons.length - 1 : found;
  const [open, setOpen] = useState(() => new Set([inProgress]));
  const allOpen = open.size === item.seasons.length;
  const flip = (s: number) => {
    const next = new Set(open);
    if (!next.delete(s)) next.add(s);
    setOpen(next);
  };
  const colour = (index: number) => vars({ '--c': fade(all > 1 ? index / (all - 1) : 1) });
  return (
    <section className="o-seasons" aria-labelledby="o-seasons">
      <div className="o-seasons__head">
        <h2 id="o-seasons" className="o-h2">
          Seasons <Count>{item.seasons.length}</Count>
        </h2>
        {item.seasons.length > 1 ? (
          <button
            type="button"
            className="o-btn o-btn--small"
            onClick={() => setOpen(allOpen ? new Set() : new Set(item.seasons.keys()))}
          >
            {allOpen ? 'Fold all' : 'Open all'}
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
        const id = `o-season-${s}`;
        return (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
            key={s}
            className={`o-season o-season--${state} ${isOpen ? 'is-open' : ''}`}
          >
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => flip(s)}
                className="o-season__fold"
              >
                <span
                  className="o-season__ring o-bright"
                  aria-hidden="true"
                  style={colour(start + (season.length - 1) / 2)}
                >
                  {state === 'done' ? <Icon name="check" /> : s + 1}
                </span>
                <span className="o-season__name">
                  Season {s + 1}
                  <small>
                    {seen} of {season.length} watched
                    {state === 'now' && item.entry ? ' · in progress' : ''}
                  </small>
                </span>
                <span aria-hidden="true" className="o-season__dots">
                  {season.map((name, e) => (
                    <i
                      key={`${e}-${name}`}
                      className={`o-dot ${e < seen ? 'is-on' : ''}`}
                      style={colour(start + e)}
                    />
                  ))}
                </span>
                <Icon name="down" className="o-season__arrow" />
              </button>
            </h3>
            {isOpen ? (
              <ul id={id} className="o-eps">
                {season.map((name, e) => {
                  const index = start + e;
                  const days = airsIn(item, index);
                  const isNext = index === watched && !!item.entry;
                  return (
                    <li key={`${e}-${name}`} className={isNext ? 'is-next' : ''}>
                      <label className="o-ep">
                        <input
                          type="checkbox"
                          aria-label={`Watched S${s + 1} E${e + 1}, ${name}`}
                          checked={index < watched}
                          disabled={!isAired(item, index)}
                          onChange={() => checkEpisode(index)}
                          className="o-bright"
                          style={colour(index)}
                        />
                        <span className="o-ep__n">{e + 1}</span>
                        <span className="o-ep__name">
                          {name}
                          {isNext ? <span className="o-chip o-chip--next">Next</span> : null}
                        </span>
                        <span className="o-ep__date">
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

/** Titles that share this one's genres: on the right of a Movie, under the Seasons of a Series. */
function MoreLikeThis({ item }: { item: Item }) {
  const shared = (other: Item) => other.genres.filter((g) => item.genres.includes(g)).length;
  const alike = useItems()
    .filter((other) => other.id !== item.id && shared(other) > 0)
    .sort(
      (a, b) =>
        shared(b) - shared(a) ||
        Number(b.kind === item.kind) - Number(a.kind === item.kind) ||
        b.year - a.year,
    )
    .slice(0, 5);
  if (!alike.length) return null;
  return (
    <section className="o-alike" aria-labelledby="o-alike">
      <h2 id="o-alike" className="o-h2 o-h2--raspberry">
        More like this
      </h2>
      <ul>
        {alike.map((other) => (
          <li key={other.id}>
            <MediaLink
              item={other}
              label={`${other.title}, ${other.kind}, ${other.year}`}
              className="o-alike__item"
            >
              <Poster item={other} />
              <span className="o-alike__title">{other.title}</span>
              <span className="o-alike__note">
                {other.entry ? statusNames[other.entry.status] : `${other.kind} · ${other.year}`}
              </span>
            </MediaLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Media() {
  const item = useMediaItem();
  const [kind, ...rest] = facts(item);
  return (
    <div className={`o-media ${item.seasons.length ? '' : 'o-media--movie'}`}>
      <div className="o-media__head">
        <p className="o-accent o-media__kind">{kind}</p>
        <h1 className="o-media__title">{item.title}</h1>
        <ul className="o-facts">
          {rest.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
          {item.genres.slice(0, 3).map((genre) => (
            <li key={genre} className="o-facts__genre">
              {genre}
            </li>
          ))}
        </ul>
        <p className="o-media__overview">{item.overview || 'No synopsis.'}</p>
      </div>
      <aside className="o-ticket" aria-label="Your entry">
        <div className="o-ticket__art o-night">
          <Mark className="o-ticket__mark" />
          <div className="o-ticket__poster">
            <Poster item={item} />
          </div>
        </div>
        <Entry item={item} />
      </aside>
      {item.seasons.length ? <Seasons item={item} /> : null}
      <MoreLikeThis item={item} />
    </div>
  );
}
