// PROTOTYPE, throwaway: the Media page of the "programme" direction. An article: headline,
// standfirst, the entry in the margin column, and the Seasons as chapters in two columns.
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
  whenText,
} from '../../kit';
import { canPause, longDate, MarkButton, Plate, Progress, StatusSelect } from './parts';

function Rating({ item }: { item: Item }) {
  const { rate } = useEntry(item);
  const rating = item.entry?.rating ?? 0;
  return (
    <fieldset className="p-rating">
      <legend className="p-hidden">Your rating, {rating || 'none'} of 5</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          aria-pressed={rating === n}
          title="Press again for the half below"
          onClick={() => rate(n)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <clipPath id={`p-star-${n}`}>
                <rect width={rating >= n ? 24 : rating >= n - 0.5 ? 12 : 0} height="24" />
              </clipPath>
            </defs>
            <path d={star} clipPath={`url(#p-star-${n})`} className="p-star-ink" />
            <path d={star} className="p-star-edge" />
          </svg>
        </button>
      ))}
      <span aria-hidden="true" className="p-rating-figure">
        {rating || ''}
      </span>
    </fieldset>
  );
}
const star =
  'M12 2.500 14.900 8.900 21.900 9.700 16.700 14.400 18.100 21.300 12 17.800 5.900 21.300 7.300 14.400 2.100 9.700 9.100 8.900Z';

// Kept in memory, like everything else here.
const kept = new Map<string, string>();
function Notes({ item }: { item: Item }) {
  const [text, setText] = useState(kept.get(item.id) ?? '');
  return (
    <textarea
      id="p-notes"
      rows={2}
      value={text}
      placeholder="Write something down"
      onChange={(e) => {
        kept.set(item.id, e.target.value);
        setText(e.target.value);
      }}
      className="p-notes"
    />
  );
}

function EntryColumn({ item }: { item: Item }) {
  const { togglePaused, remove, setStatus } = useEntry(item);
  const { entry } = item;
  if (!entry)
    return (
      <aside aria-labelledby="p-entry" className="p-entry">
        <h2 id="p-entry" className="p-rubric">
          Not on your lists
        </h2>
        <button
          type="button"
          onClick={() => setStatus('plan_to_watch')}
          className="p-button p-solid p-block"
        >
          Add to Plan to watch
        </button>
        <div className="p-entry-row">
          <span className="p-label">Or add it as</span>
          <StatusSelect item={item} large />
        </div>
      </aside>
    );
  const next = nextUp(item);
  const episode = episodeAt(item, entry.watched);
  return (
    <aside aria-labelledby="p-entry" className="p-entry">
      <h2 id="p-entry" className="p-rubric">
        Your entry
      </h2>
      <div className="p-entry-row">
        <span className="p-label">Status</span>
        <StatusSelect item={item} large />
        {entry.paused ? <p className="p-note">Paused, so it stays off Home.</p> : null}
      </div>
      {total(item) ? (
        <div className="p-entry-row">
          <span className="p-label">Progress</span>
          <Progress item={item} words />
        </div>
      ) : null}
      {next && canPause(item) ? (
        <div className="p-entry-row">
          <span className="p-label">
            {episode ? 'Next episode' : next.days > 0 ? 'Release date' : 'Released'}
          </span>
          <p className="p-next">
            {episode ? (
              <>
                {episode.code} <i>{episode.name}</i>
              </>
            ) : (
              longDate(next.days)
            )}
          </p>
          <p className="p-note">
            {episode ? `${dateText(next.days)}, ` : ''}
            {whenText(next.days).toLowerCase()}
          </p>
          <MarkButton item={item} solid />
        </div>
      ) : null}
      <div className="p-entry-row">
        <span className="p-label">Rating</span>
        <Rating item={item} />
      </div>
      <div className="p-entry-row">
        <label htmlFor="p-notes" className="p-label">
          Notes
        </label>
        <Notes key={item.id} item={item} />
      </div>
      <div className="p-entry-end">
        {canPause(item) ? (
          <button type="button" onClick={togglePaused} className="p-textlink">
            {entry.paused ? 'Resume' : 'Pause'}
          </button>
        ) : null}
        <button type="button" onClick={remove} className="p-textlink">
          Remove
        </button>
      </div>
    </aside>
  );
}

function Episode({ item, index, number }: { item: Item; index: number; number: number }) {
  const { checkEpisode } = useEntry(item);
  const watched = item.entry?.watched ?? 0;
  const aired = isAired(item, index);
  const { code, name } = episodeAt(item, index) ?? {};
  const next = item.entry && index === watched;
  return (
    <li>
      <label className={`p-episode ${aired ? '' : 'p-unaired'}`}>
        <input
          type="checkbox"
          aria-label={`${code} ${name}, watched`}
          checked={index < watched}
          disabled={!aired}
          onChange={() => checkEpisode(index)}
        />
        <span className="p-episode-number">{number}</span>
        <span className="p-episode-name">
          {next ? <mark className="p-mark">{name}</mark> : name}
          {next ? <span className="p-hidden"> (next)</span> : null}
        </span>
        <span className="p-episode-date">{dateText(airsIn(item, index))}</span>
      </label>
    </li>
  );
}

function Chapters({ item }: { item: Item }) {
  const watched = item.entry?.watched ?? 0;
  let start = 0;
  return item.seasons.map((season, s) => {
    const first = start;
    start += season.length;
    const seen = Math.min(Math.max(watched - first, 0), season.length);
    return (
      // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
      <section key={s} className="p-chapter">
        <h2>
          <span className="p-chapter-word">Season </span>
          <span className="p-chapter-number">{s + 1}</span>
          <span className="p-chapter-seen">
            {seen === season.length
              ? `All ${season.length} watched`
              : `${seen} of ${season.length}`}
          </span>
        </h2>
        <ol>
          {season.map((name, e) => (
            <Episode key={`${e}-${name}`} item={item} index={first + e} number={e + 1} />
          ))}
        </ol>
      </section>
    );
  });
}

/** Short titles are set as large as the measure takes; long ones step down. */
const setting = (title: string) =>
  title.length <= 10 ? 'p-title-l' : title.length <= 20 ? 'p-title-m' : 'p-title-s';

export function MediaPage() {
  const item = useMediaItem();
  return (
    <article className="p-article">
      <header>
        <h1 className={`p-title ${setting(item.title)}`}>{item.title}</h1>
        <p className="p-facts">
          {facts(item).map((f) => (
            <span key={f}>{f}</span>
          ))}
        </p>
      </header>
      <div className="p-article-top">
        <Plate item={item} />
        <div className="p-article-text">
          <p className="p-standfirst">{item.overview}</p>
          <p className="p-genres">{item.genres.join(', ')}</p>
        </div>
        <EntryColumn item={item} />
      </div>
      <Chapters item={item} />
    </article>
  );
}
