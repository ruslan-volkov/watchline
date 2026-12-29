// PROTOTYPE, throwaway: Orbit's Media page. One aubergine block holds the poster, the facts and the
// entry; under it every Season is a row of Episode dots that are real checkboxes, and never folds.
import { useState } from 'react';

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
  useNav,
  whenText,
} from '../../kit';
import {
  Count,
  fade,
  Icon,
  MarkButton,
  Poster,
  ProgressDots,
  RatingEdit,
  StatusSelect,
  vars,
} from './parts';

function Entry({ item }: { item: Item }) {
  const { remove, togglePaused } = useEntry(item);
  const { toast } = useNav();
  const { entry } = item;
  const next = entry ? nextUp(item) : null;
  const episode = entry ? episodeAt(item, entry.watched) : null;
  const all = total(item);
  if (!entry)
    return (
      <aside className="o-entry o-base" aria-label="Your entry">
        <p className="o-accent o-entry__eyebrow">Not on your lists</p>
        <StatusSelect item={item} wide add="Add to my lists" />
        <p className="o-quiet">
          Pick a Status and it joins your lists. You can change it any time.
        </p>
      </aside>
    );
  return (
    <aside className="o-entry o-base" aria-label="Your entry">
      <p className="o-accent o-entry__eyebrow">
        Your entry{entry.paused ? <span className="o-chip">Paused</span> : null}
      </p>
      <StatusSelect item={item} wide />
      {all ? (
        <div className="o-entry__part">
          <p className="o-entry__big">
            <b>{entry.watched}</b> of {all} episodes
          </p>
          <ProgressDots item={item} count={false} />
        </div>
      ) : null}
      {next && entry.status !== 'completed' ? (
        <div className="o-entry__part">
          <p className="o-entry__label">
            {item.kind === 'Movie' ? 'Release' : 'Next episode'} ·{' '}
            {next.days < -14 ? dateText(next.days) : whenText(next.days)}
          </p>
          {episode ? (
            <p className="o-entry__next">
              {episode.code} · {episode.name}
            </p>
          ) : null}
          <MarkButton item={item} as="pop" />
        </div>
      ) : null}
      <div className="o-entry__part">
        <RatingEdit item={item} />
      </div>
      <div className="o-entry__acts">
        <button
          type="button"
          className="o-btn o-btn--wide"
          onClick={() => toast('Notes open here in the app')}
        >
          <Icon name="notes" />
          Add notes
        </button>
        {entry.status === 'watching' || entry.status === 'plan_to_watch' ? (
          <button type="button" onClick={togglePaused} className="o-btn">
            <Icon name={entry.paused ? 'play' : 'pause'} />
            {entry.paused ? 'Resume' : 'Pause'}
          </button>
        ) : null}
        <button type="button" onClick={remove} className="o-btn">
          <Icon name="remove" className="o-icon--remove" />
          Remove
        </button>
      </div>
    </aside>
  );
}

function Seasons({ item }: { item: Item }) {
  const { checkEpisode } = useEntry(item);
  const all = total(item);
  const watched = item.entry?.watched ?? 0;
  const firsts = item.seasons.map((_, s) => item.seasons.slice(0, s).flat().length);
  // The Season the person is in; with nothing left to watch, or no entry, the first.
  const current = watched < all ? firsts.filter((first) => first <= watched).length - 1 : 0;
  const [named, setNamed] = useState<number[]>([current]);
  return (
    <section className="o-seasons" aria-label="Seasons">
      {item.seasons.map((season, s) => {
        const first = firsts[s];
        const seen = Math.min(Math.max(watched - first, 0), season.length);
        const open = named.includes(s);
        const listId = `o-names-${s}`;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
          <section
            key={s}
            className={`o-season ${s === current && watched < all ? 'is-current' : ''}`}
          >
            <header className="o-season__head">
              <h2 className="o-h2">
                Season {s + 1}
                <Count>
                  {seen}/{season.length}
                </Count>
              </h2>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={listId}
                onClick={() => setNamed(open ? named.filter((n) => n !== s) : [...named, s])}
                className="o-btn o-btn--small"
              >
                {open ? 'Hide names' : 'Show names'}
              </button>
            </header>
            <div className="o-eps" role="group" aria-label={`Season ${s + 1}: watched episodes`}>
              {season.map((name, e) => {
                const index = first + e;
                const aired = isAired(item, index);
                return (
                  <label
                    key={`${e}-${name}`}
                    className={`o-ep o-bright ${index < watched ? 'is-on' : ''} ${index === watched && aired ? 'is-next' : ''}`}
                    style={vars({ '--c': fade(all > 1 ? index / (all - 1) : 1) })}
                    title={`${e + 1}. ${name}${aired ? '' : ` · airs ${dateText(airsIn(item, index))}`}`}
                  >
                    <input
                      id={`o-ep-${index}`}
                      type="checkbox"
                      aria-label={`Watched S${s + 1} E${e + 1}, ${name}${aired ? '' : ` (airs ${dateText(airsIn(item, index))})`}`}
                      checked={index < watched}
                      disabled={!aired}
                      onChange={() => checkEpisode(index)}
                    />
                    <span aria-hidden="true">{e + 1}</span>
                  </label>
                );
              })}
            </div>
            <ol id={listId} className="o-names" hidden={!open}>
              {season.map((name, e) => {
                const index = first + e;
                const aired = isAired(item, index);
                return (
                  <li
                    key={`${e}-${name}`}
                    className={`${index < watched ? 'is-on' : ''} ${index === watched ? 'is-next' : ''}`}
                  >
                    <label htmlFor={`o-ep-${index}`}>
                      <span className="o-names__n">{e + 1}</span>
                      <span className="o-names__name">{name}</span>
                      <span className="o-names__date">
                        {index === watched && aired ? 'Next · ' : ''}
                        {aired ? '' : 'Airs '}
                        {dateText(airsIn(item, index))}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </section>
  );
}

export function Media() {
  const item = useMediaItem();
  return (
    <>
      <section className="o-media o-night">
        <div className="o-media__poster">
          <Poster item={item} />
        </div>
        <div className="o-media__text">
          <ul className="o-facts">
            {facts(item).map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <h1 className="o-media__title">{item.title}</h1>
          {item.genres.length ? (
            <p className="o-accent o-media__genres">{item.genres.join(', ')}</p>
          ) : null}
          <p className="o-media__overview">{item.overview || 'No synopsis.'}</p>
        </div>
        <Entry item={item} />
      </section>
      {item.seasons.length ? <Seasons item={item} /> : null}
    </>
  );
}
