// PROTOTYPE, throwaway: G, "Matinee II" (issue #459, round 2). F grown up: cream ground, aubergine
// ink, the logo's amber-to-pink fade as the one accent, and a day that holds several releases.
//
// 1. Lists: posters first, with the switch kept (a table second). The six views are a row of chips
//    with their counts. In a view that holds one Status the Status pill steps back to a "more" button.
// 2. Media: F's page. The poster and the entry are one sticky "ticket" on the left; the Seasons fold
//    on the right, and the Season in progress starts open. A Movie gets "More like this" on the right.
// 3. The Library's counters: a small card of big numerals filled with the fade, at the top of Lists.
// Navigation: F's floating pill of top tabs and the bottom bar under 900px. The account menu holds
// the Layout choice, Standard or Console.
// Several releases on one day: "Tonight" is a bill of equal posters, each with its Mark; a day of
// the Timeline is one date over one card; on the year line a day is one deck of posters. To look at
// other counts, add `today=2` (0 to 9) or `later=8` to the address.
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
import { HeroMark, Home } from './Home';
import { Lists } from './Lists';
import { Media } from './Media';
import { Icon, PosterCard, usePop } from './parts';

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
  const pop = usePop();
  const { set, toast } = useNav();
  return (
    <div ref={pop.menu} className="mn-menu">
      <button
        type="button"
        {...pop.trigger}
        aria-label={`Account menu, ${person.username}`}
        className="mn-avatar"
      >
        {person.initial}
      </button>
      {pop.open ? (
        <div {...pop.panel}>
          <p className="mn-pop-title">Signed in as {person.username}</p>
          <fieldset className="mn-pop-group">
            <legend className="mn-pop-title">Layout</legend>
            {/* biome-ignore lint/a11y/useSemanticElements: a menu of buttons, not a form's radios */}
            <button
              type="button"
              role="menuitemradio"
              aria-checked="true"
              onClick={pop.shut}
              className="mn-pop-item"
            >
              <Icon name="posters" />
              <span>Standard</span>
              <Icon name="check" />
            </button>
            {/* biome-ignore lint/a11y/useSemanticElements: a menu of buttons, not a form's radios */}
            <button
              type="button"
              role="menuitemradio"
              aria-checked="false"
              onClick={pop.run(() => set({ mode: 'console' }))}
              className="mn-pop-item"
            >
              <Icon name="console" />
              <span>
                Console
                <small> · dense tables</small>
              </span>
            </button>
          </fieldset>
          <hr />
          <button
            type="button"
            role="menuitem"
            className="mn-pop-item"
            onClick={pop.run(() => toast('Settings open here'))}
          >
            <span>Settings</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="mn-pop-item mn-danger"
            onClick={pop.shut}
          >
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
      <HeroMark />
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

export default function MatineeTwo() {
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
