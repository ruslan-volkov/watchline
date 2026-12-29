// PROTOTYPE, throwaway: Console's navigation. A side bar from 900px, a top line and a bottom bar under it.
import { useEffect, useRef, useState } from 'react';

import {
  counters,
  inList,
  listKeys,
  lists,
  logoFiles,
  navCounts,
  person,
  useItems,
  useNav,
} from '../kit';
import { listKey, rail, shortcuts, useDesk, usePlace } from './model';
import { Glyph, Icon, type IconName, Popover, Switch } from './parts';

const pages: [string, string, IconName][] = [
  ['home', 'Home', 'home'],
  ['lists', 'Lists', 'lists'],
  ['friends', 'Friends', 'friends'],
  ['recommendations', 'Recommendations', 'recommendations'],
];

/** The page the person is on: beside an open Media, that is where they opened it from. */
export function useCurrent() {
  const { page } = useNav();
  const { base } = usePlace();
  return page === 'media' ? base : page;
}

function Logo() {
  return (
    <>
      <img src={logoFiles.onLightSmall} alt="" className="logo when-light" />
      <img src={logoFiles.onDarkSmall} alt="" className="logo when-dark" />
    </>
  );
}

/**
 * Media Search. A press or `/` shows Trending at once; reaching it with Tab moves nobody until they
 * type or press Enter. Escape goes back to where they were.
 */
export function SearchField({ autoFocus = false }: { autoFocus?: boolean }) {
  const { page, go } = useNav();
  const { base, q: placeQ, leaveSearch } = usePlace();
  const input = useRef<HTMLInputElement>(null);
  const searching = page === 'search' || (page === 'media' && base === 'search');
  const enter = (text: string) => go('search', text ? { q: text } : {});
  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);
  return (
    <search className="search">
      <Icon name="search" />
      <input
        ref={input}
        type="search"
        data-search=""
        aria-label="Search for a movie or series"
        placeholder="Search"
        value={searching ? (placeQ.q ?? '') : ''}
        onPointerUp={() => !searching && enter('')}
        onChange={(e) => enter(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !searching) enter('');
          if (e.key !== 'Escape') return;
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.blur();
          if (searching) leaveSearch();
        }}
      />
      <kbd aria-hidden="true">/</kbd>
    </search>
  );
}

function Feedback({ className, named = false }: { className: string; named?: boolean }) {
  const { toast } = useNav();
  const [text, setText] = useState('');
  return (
    <Popover
      label="Send feedback"
      className={className}
      trigger={
        <>
          <Icon name="feedback" />
          {named ? <span>Send feedback</span> : null}
        </>
      }
    >
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            close();
            setText('');
            toast('Feedback sent (not really: this is a prototype)');
          }}
        >
          <label>
            What should be better?
            <textarea required rows={4} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <button type="submit" className="primary">
            Send feedback
          </button>
        </form>
      )}
    </Popover>
  );
}

function Account({ className, named = false }: { className: string; named?: boolean }) {
  const { toast, set } = useNav();
  const on = shortcuts.use();
  return (
    <Popover
      label={`Account menu, ${person.username}`}
      className={className}
      trigger={
        <>
          <span className="avatar">{person.initial}</span>
          {named ? <span>{person.username}</span> : null}
        </>
      }
    >
      {(close) => (
        <>
          <p className="note">Today’s settings (language, theme, analytics) go here.</p>
          <div className="layout">
            <span aria-hidden="true">Layout</span>
            <Switch<'standard' | 'console'>
              label="Layout"
              options={{ standard: 'Standard', console: 'Console' }}
              value="console"
              pick={(layout) => layout === 'standard' && set({ mode: '' })}
            />
          </div>
          <label className="choice">
            <input type="checkbox" checked={on} onChange={shortcuts.flip} />
            Single-key shortcuts
          </label>
          <button
            type="button"
            onClick={() => {
              close();
              toast('Signing out isn’t part of this prototype');
            }}
          >
            Sign out
          </button>
        </>
      )}
    </Popover>
  );
}

function PageButton({ page, name, icon }: { page: string; name: string; icon: IconName }) {
  const { go } = useNav();
  const current = useCurrent() === page;
  const count = navCounts[page as keyof typeof navCounts];
  return (
    <button
      type="button"
      aria-current={current ? 'page' : undefined}
      aria-label={count ? `${name}, ${count} new` : name}
      title={name}
      onClick={() => go(page)}
      className="place"
    >
      <Icon name={icon} />
      <span className="name">{name}</span>
      {count ? <span className="count">{count}</span> : null}
    </button>
  );
}

function Views() {
  const { go } = useNav();
  const { q } = usePlace();
  const current = useCurrent() === 'lists';
  const items = useItems();
  return (
    <ul className="views">
      {listKeys.map((key) => (
        <li key={key}>
          <button
            type="button"
            className="place"
            aria-current={current && listKey(q) === key ? 'true' : undefined}
            onClick={() => go('lists', { list: key })}
          >
            <Glyph of={key} />
            <span className="name">{lists[key].name}</span>
            <span className="number">{inList(items, key).length}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function SideBar() {
  const { go } = useNav();
  const narrow = rail.use();
  const toggle = (
    <button
      type="button"
      className="square"
      aria-expanded={!narrow}
      aria-label="Side bar"
      title={narrow ? 'Expand the side bar' : 'Collapse the side bar'}
      onClick={rail.flip}
    >
      <Icon name="side" />
    </button>
  );
  return (
    <div className="side" data-narrow={narrow || undefined}>
      <div className="side-top">
        <button
          type="button"
          aria-label="Ostensibly, home"
          className="brand"
          onClick={() => go('home')}
        >
          {narrow ? <img src={logoFiles.tile} alt="" className="tile" /> : <Logo />}
        </button>
        {toggle}
      </div>
      {narrow ? (
        <button
          type="button"
          aria-label="Search"
          title="Search"
          className="place"
          onClick={() => go('search')}
        >
          <Icon name="search" />
        </button>
      ) : (
        <SearchField />
      )}
      <nav aria-label="Pages">
        {pages.map(([page, name, icon]) => (
          <div key={page}>
            <PageButton page={page} name={name} icon={icon} />
            {page === 'lists' && !narrow ? <Views /> : null}
          </div>
        ))}
      </nav>
      <div className="side-foot">
        <Feedback className="place" named={!narrow} />
        <Account className="place" named={!narrow} />
      </div>
    </div>
  );
}

function PhoneBars() {
  const { go } = useNav();
  return (
    <>
      <header className="top-line">
        <button
          type="button"
          aria-label="Ostensibly, home"
          className="brand"
          onClick={() => go('home')}
        >
          <Logo />
        </button>
        <button type="button" aria-label="Search" className="square" onClick={() => go('search')}>
          <Icon name="search" />
        </button>
        <Feedback className="square" />
        <Account className="square" />
      </header>
      <nav aria-label="Pages" className="bottom-bar">
        {pages.map(([page, name, icon]) => (
          <PageButton key={page} page={page} name={name} icon={icon} />
        ))}
      </nav>
    </>
  );
}

export const Navigation = () => (useDesk() ? <SideBar /> : <PhoneBars />);

/** The foot of the window: the Library's counters, the keys, the privacy policy. */
export function StatusBar() {
  const { page, toast } = useNav();
  const { base } = usePlace();
  const { movies, series, episodes, averageRating } = counters(useItems());
  const on = shortcuts.use();
  const rows = ['home', 'lists', 'search'].includes(page === 'media' ? base : page);
  return (
    <footer className="foot">
      <dl aria-label="Your library">
        <div>
          <dt>Movies</dt>
          <dd>{movies}</dd>
        </div>
        <div>
          <dt>Series</dt>
          <dd>{series}</dd>
        </div>
        <div>
          <dt>Episodes</dt>
          <dd>{episodes}</dd>
        </div>
        <div>
          <dt>Average rating</dt>
          <dd>{averageRating?.toFixed(1) ?? '–'}</dd>
        </div>
      </dl>
      {rows && on ? (
        <p className="keys">
          <kbd>J</kbd>
          <kbd>K</kbd> next, previous <kbd>M</kbd> mark <kbd>Esc</kbd> close
        </p>
      ) : null}
      <a
        href="#privacy"
        onClick={(e) => {
          e.preventDefault();
          toast('The privacy policy isn’t part of this prototype');
        }}
      >
        Privacy policy
      </a>
    </footer>
  );
}
