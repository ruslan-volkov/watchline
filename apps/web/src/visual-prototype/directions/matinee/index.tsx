// PROTOTYPE, throwaway: F, "Matinee" (issue #459). An afternoon screening: cream ground, aubergine
// ink, the logo's amber-to-pink fade as the one accent, large soft shapes and large posters.
//
// 1. Lists: posters first, with the switch kept (a table second). The six views are a row of chips
//    with their counts, not a left column.
// 2. Media: the poster and the entry are one sticky "ticket" on the left; the Seasons fold on the
//    right, and the Season in progress starts open.
// 3. The Library's counters: a small card of big numerals filled with the fade, at the top of Lists.
// Navigation: the agreed top tabs and bottom bar, drawn as one floating pill. Home is a tab too, the
// current page's tab is filled with the fade, and the search field takes the middle of the bar.
import './style.css';

import {
  type Item,
  logoFiles,
  Mark,
  navCounts,
  person,
  searchTitles,
  useItems,
  useMenu,
  useNav,
} from '../../kit';
import { Home, Spiral } from './Home';
import { Lists } from './Lists';
import { Media } from './Media';
import { Icon, PosterCard } from './parts';

const links: [string, string][] = [
  ['home', 'Home'],
  ['lists', 'Lists'],
  ['friends', 'Friends'],
  ['recommendations', 'Recommendations'],
];
const countOf = (page: string) =>
  page === 'friends'
    ? navCounts.friends
    : page === 'recommendations'
      ? navCounts.recommendations
      : 0;

function Tabs({ className }: { className: string }) {
  const { page, go } = useNav();
  return (
    <nav aria-label="Pages" className={className}>
      {links.map(([key, name]) => {
        const count = countOf(key);
        return (
          <button
            key={key}
            type="button"
            aria-current={page === key ? 'page' : undefined}
            aria-label={count ? `${name}, ${count} new` : undefined}
            onClick={() => go(key)}
          >
            <span className="mn-tab-icon">
              <Icon name={key} />
              {count ? <span className="mn-badge">{count}</span> : null}
            </span>
            <span className="mn-tab-name">{name}</span>
            {count ? <span className="mn-badge mn-badge-inline">{count}</span> : null}
          </button>
        );
      })}
    </nav>
  );
}

function Account() {
  const { open, menu, panelId, toggle, close } = useMenu();
  return (
    <div ref={menu} className="mn-menu">
      <button
        type="button"
        aria-label={`Account menu, ${person.username}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="mn-avatar"
      >
        {person.initial}
      </button>
      {open ? (
        <div id={panelId} className="mn-pop mn-pop-right">
          <p className="mn-pop-title">Signed in as {person.username}</p>
          <button type="button" className="mn-pop-item" onClick={close}>
            <span>Settings</span>
          </button>
          <button type="button" className="mn-pop-item mn-danger" onClick={close}>
            <span>Sign out</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function TopBar() {
  const { page, q, go, set, toast } = useNav();
  const search = (text: string) =>
    page === 'search' ? set({ q: text }) : go('search', { q: text });
  return (
    <header className="mn-top">
      <div className="mn-topbar">
        <button
          type="button"
          aria-label="Ostensibly, home"
          onClick={() => go('home')}
          className="mn-logo"
        >
          <img src={logoFiles.onLightSmall} alt="" className="mn-logo-word mn-on-light" />
          <img src={logoFiles.onDarkSmall} alt="" className="mn-logo-word mn-on-dark" />
          <img src={logoFiles.tile} alt="" className="mn-logo-tile" />
        </button>
        <Tabs className="mn-tabs" />
        <search className="mn-search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Search for a movie or series"
            placeholder="Search movies and series"
            value={page === 'search' ? (q.q ?? '') : ''}
            onFocus={() => page !== 'search' && search('')}
            onChange={(e) => search(e.target.value)}
          />
        </search>
        <button
          type="button"
          aria-label="Send feedback"
          title="Send feedback"
          onClick={() => toast('The feedback form opens here')}
          className="mn-feedback"
        >
          <Icon name="feedback" />
          <span>Send feedback</span>
        </button>
        <Account />
      </div>
    </header>
  );
}

function Search() {
  const { q } = useNav();
  const items = useItems();
  const text = (q.q ?? '').trim();
  const found = searchTitles(items, text);
  return (
    <>
      <div className="mn-head">
        <div>
          <p className="mn-kicker mn-kicker-plain">Media Search</p>
          <h1 className="mn-display">{text ? `Results for “${text}”` : 'Trending this week'}</h1>
        </div>
        {text && found.length ? (
          <p className="mn-today">
            {found.length} title{found.length > 1 ? 's' : ''}
          </p>
        ) : null}
      </div>
      {found.length ? (
        <ul className="mn-grid mn-grid-search">
          {found.map((item: Item) => (
            <PosterCard key={item.id} item={item} note={`${item.kind} · ${item.year}`} />
          ))}
        </ul>
      ) : (
        <p className="mn-empty mn-panel">
          Nothing by that name among the {items.length} titles here. Try “the” or “dune”.
        </p>
      )}
    </>
  );
}

/** Friends and Recommendations: not on the web yet. */
function Elsewhere() {
  const { page } = useNav();
  const friends = page !== 'recommendations';
  const count = friends ? navCounts.friends : navCounts.recommendations;
  return (
    <section className="mn-hero mn-hero-quiet" aria-labelledby="mn-elsewhere">
      <Spiral className="mn-hero-spiral" />
      <div className="mn-hero-text">
        <p className="mn-kicker">
          <span className="mn-kicker-dot" />
          {friends ? `${count} friend requests` : `${count} new recommendations`}
        </p>
        <h1 id="mn-elsewhere" className="mn-display mn-display-hero">
          {friends ? 'Friends' : 'Recommendations'}
        </h1>
        <p className="mn-hero-line">On the phone app for now, and coming to the web.</p>
      </div>
    </section>
  );
}

const pages: Record<string, () => React.ReactNode> = {
  home: Home,
  lists: Lists,
  media: Media,
  search: Search,
};

export default function Matinee() {
  const { page, q, toast } = useNav();
  const Page = pages[page] ?? Elsewhere;
  return (
    <div className="mn-root">
      <TopBar />
      <main className="mn-wrap mn-main">
        <Page key={page + (q.id ?? '')} />
      </main>
      <footer className="mn-wrap mn-foot">
        <Mark ground="light" className="mn-foot-mark mn-on-light" />
        <Mark ground="dark" className="mn-foot-mark mn-on-dark" />
        <a href="#privacy" onClick={(e) => e.preventDefault()}>
          Privacy policy
        </a>
        <button type="button" onClick={() => toast('The feedback form opens here')}>
          Send feedback
        </button>
      </footer>
      <Tabs className="mn-bottom" />
    </div>
  );
}
