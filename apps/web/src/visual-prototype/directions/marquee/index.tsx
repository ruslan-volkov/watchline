// PROTOTYPE, throwaway: B "Marquee", issue #459. The logo's aubergine is the app's ground: a cinema
// at night. The marquee's bulbs are the logo's dots, and the posters are lit like the features.
//
// 1. Lists: posters only, a wall. The title, one line and the Status control sit under every poster.
// 2. Media: an immersive hero (the poster blurred and washed in aubergine) that holds the entry's
//    controls. Seasons are tabs, one shown at a time; nothing folds.
// 3. The Library's counters: a ticket stub across the top of Lists.
// Navigation: as chosen (top tabs, a bottom bar under 900px). Home is a named tab, the band stays
// aubergine in both themes, and the row of bulbs under it lights up below the current page.
import './style.css';

import { logoFiles, navCounts, person, useMenu, useNav } from '../../kit';
import { Home } from './Home';
import { Lists } from './Lists';
import { Media } from './Media';
import { Search, Soon } from './Other';
import { Icon, type IconName, PageLink } from './parts';

const pages: { key: string; name: string; count?: number }[] = [
  { key: 'home', name: 'Home' },
  { key: 'lists', name: 'Lists' },
  { key: 'friends', name: 'Friends', count: navCounts.friends },
  {
    key: 'recommendations',
    name: 'Recommendations',
    count: navCounts.recommendations,
  },
];

function Count({ n, of }: { n: number; of: string }) {
  return (
    <span className="mq-badge">
      {n}
      <span className="mq-sr"> new in {of}</span>
    </span>
  );
}

function Header() {
  const { page, q, go, set } = useNav();
  const { open, menu, panelId, toggle } = useMenu();
  const search = (text: string) =>
    page === 'search' ? set({ q: text }) : go('search', { q: text });
  return (
    <header className="mq-header mq-night">
      <div className="mq-wrap mq-header-row">
        <PageLink page="home" className="mq-logo" label="Ostensibly, home">
          <img src={logoFiles.onDark} alt="" className="mq-logo-full" />
          <img src={logoFiles.tile} alt="" className="mq-logo-tile" />
        </PageLink>
        <nav aria-label="Pages" className="mq-tabs">
          {pages.map((p) => (
            <PageLink
              key={p.key}
              page={p.key}
              className="mq-tab"
              current={page === p.key ? 'page' : undefined}
            >
              {p.name}
              {p.count ? <Count n={p.count} of={p.name} /> : null}
            </PageLink>
          ))}
        </nav>
        <search className="mq-search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Search for a movie or series"
            placeholder="Search movies and series"
            value={page === 'search' ? (q.q ?? '') : ''}
            // A click opens Trending; a keyboard only passing through the band stays on its page.
            onClick={() => page !== 'search' && search('')}
            onKeyDown={(event) => event.key === 'Enter' && page !== 'search' && search('')}
            onChange={(event) => search(event.target.value)}
          />
        </search>
        <button type="button" aria-label="Send feedback" className="mq-header-link">
          <Icon name="feedback" />
          <span>Send feedback</span>
        </button>
        <div ref={menu} className="mq-account">
          <button
            type="button"
            aria-label={`Account menu, ${person.username}`}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={toggle}
            className="mq-account-button"
          >
            {person.initial}
          </button>
          {open ? (
            <div id={panelId} className="mq-pop mq-account-pop">
              <p className="mq-account-name">{person.username}</p>
              <p>Today's fields and Sign out</p>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

function BottomBar() {
  const { page } = useNav();
  return (
    <nav aria-label="Pages" className="mq-bar mq-night">
      {pages.map((p) => (
        <PageLink
          key={p.key}
          page={p.key}
          className="mq-bar-item"
          current={page === p.key ? 'page' : undefined}
          label={p.count ? `${p.name}, ${p.count} new` : p.name}
        >
          <span className="mq-bar-icon">
            <Icon name={p.key as IconName} />
            {p.count ? <span className="mq-badge">{p.count}</span> : null}
          </span>
          <span className="mq-bar-name">{p.name}</span>
        </PageLink>
      ))}
    </nav>
  );
}

const views: Record<string, () => React.ReactNode> = {
  home: Home,
  lists: Lists,
  media: Media,
  search: Search,
};

export default function Marquee() {
  const { page, q } = useNav();
  const Page = views[page] ?? Soon;
  return (
    <div className="mq">
      <Header />
      <main>
        <Page key={page + (q.id ?? '')} />
      </main>
      <footer className="mq-footer mq-night">
        <div className="mq-wrap">
          <img src={logoFiles.wordYellow} alt="Ostensibly" />
          <a href="#/privacy" onClick={(event) => event.preventDefault()}>
            Privacy policy
          </a>
        </div>
      </footer>
      <BottomBar />
    </div>
  );
}
