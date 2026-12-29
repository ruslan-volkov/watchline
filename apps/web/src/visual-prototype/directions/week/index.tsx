// PROTOTYPE, throwaway: I, "Week" (issue #459, round 2). Home is a fortnight of dots, one per day,
// each holding a pip per title; the chosen day opens into the stage under it. Between F and D: F's
// cream, softness and Fraunces, D's dots wherever a dot counts something, colour walking the fade.
//
// 1. Lists: posters first, with the table kept behind a switch. The six views are Home's strip again:
//    six dots sized by how many titles they hold.
// 2. Media: Matinee's page. A sticky poster and entry on the left, folding Seasons on the right.
// 3. The Library's counters: a line of four figures beside the title of Lists.
// Navigation: the agreed top tabs and bottom bar. The tabs float in their own pill between the logo
// and the search field; what is current or chosen is aubergine everywhere, with a dot of the fade.
import './style.css';

import {
  logoFiles,
  Mark,
  navCounts,
  person,
  searchTitles,
  useItems,
  useMenu,
  useNav,
} from '../../kit';
import { Home } from './Home';
import { Lists } from './Lists';
import { Media } from './Media';
import { hue, Icon, PosterCard } from './parts';

const links: { key: string; name: string; count?: number }[] = [
  { key: 'home', name: 'Home' },
  { key: 'lists', name: 'Lists' },
  { key: 'friends', name: 'Friends', count: navCounts.friends },
  { key: 'recommendations', name: 'Recommendations', count: navCounts.recommendations },
];

function Tabs({ className }: { className: string }) {
  const { page, go } = useNav();
  return (
    <nav aria-label="Pages" className={className}>
      {links.map(({ key, name, count }) => (
        <button
          key={key}
          type="button"
          aria-current={page === key ? 'page' : undefined}
          aria-label={count ? `${name}, ${count} new` : undefined}
          onClick={() => go(key)}
        >
          <Icon name={key} />
          <span>{name}</span>
          {count ? <span className="wk-badge">{count}</span> : null}
        </button>
      ))}
    </nav>
  );
}

function Account() {
  const { set } = useNav();
  const { open, menu, panelId, toggle, close } = useMenu();
  return (
    <div ref={menu} className="wk-menu">
      <button
        type="button"
        aria-label={`Account menu, ${person.username}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="wk-avatar"
      >
        {person.initial}
      </button>
      {open ? (
        <div id={panelId} className="wk-pop wk-pop-right wk-pop-account">
          <p className="wk-pop-title">Signed in as {person.username}</p>
          <button type="button" className="wk-pop-item" onClick={close}>
            Settings
          </button>
          <hr />
          <fieldset>
            <legend className="wk-pop-title">Layout</legend>
            <button type="button" aria-pressed="true" className="wk-pop-item" onClick={close}>
              <span className="wk-pop-name">
                Standard
                <small>Days, posters, room to look</small>
              </span>
              <Icon name="check" />
            </button>
            <button
              type="button"
              aria-pressed="false"
              className="wk-pop-item"
              onClick={() => set({ mode: 'console' })}
            >
              <span className="wk-pop-name">
                Console
                <small>Dense tables and a side bar</small>
              </span>
            </button>
          </fieldset>
          <hr />
          <button type="button" className="wk-pop-item wk-danger" onClick={close}>
            Sign out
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
    <header className="wk-top">
      <div className="wk-topbar">
        <button
          type="button"
          aria-label="Ostensibly, home"
          onClick={() => go('home')}
          className="wk-logo"
        >
          <img src={logoFiles.onLightSmall} alt="" className="wk-logo-word wk-on-light" />
          <img src={logoFiles.onDarkSmall} alt="" className="wk-logo-word wk-on-dark" />
          <img src={logoFiles.tile} alt="" className="wk-logo-tile" />
        </button>
        <Tabs className="wk-tabs" />
        <search className="wk-search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Search for a movie or series"
            placeholder="Movies and series"
            value={page === 'search' ? (q.q ?? '') : ''}
            onFocus={() => page !== 'search' && search('')}
            onChange={(e) => search(e.target.value)}
          />
        </search>
        <button
          type="button"
          title="Send feedback"
          aria-label="Send feedback"
          onClick={() => toast('The feedback form opens here')}
          className="wk-round"
        >
          <Icon name="feedback" />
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
      <div className="wk-head">
        <h1 className="wk-display">{text ? `Results for “${text}”` : 'Trending this week'}</h1>
        {text && found.length ? (
          <p className="wk-note">
            {found.length} title{found.length > 1 ? 's' : ''}
          </p>
        ) : null}
      </div>
      {found.length ? (
        <ul className="wk-grid wk-grid-5">
          {found.map((item) => (
            <PosterCard key={item.id} item={item} note={`${item.kind} · ${item.year}`} />
          ))}
        </ul>
      ) : (
        <p className="wk-note">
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
  return (
    <section
      className="wk-stage wk-stage-none wk-hue"
      style={hue(friends ? 0.3 : 0.9)}
      aria-labelledby="wk-elsewhere"
    >
      <div aria-hidden="true" className="wk-stage-disc">
        <span />
      </div>
      <h1 id="wk-elsewhere" className="wk-display wk-stage-day">
        {friends ? 'Friends' : 'Recommendations'}
      </h1>
      <div className="wk-quiet">
        <p>
          {friends
            ? `${navCounts.friends} friend requests are waiting.`
            : `${navCounts.recommendations} new recommendations are waiting.`}{' '}
          On the phone app for now, and coming to the web.
        </p>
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

export default function Week() {
  const { page, q, toast } = useNav();
  const Page = pages[page] ?? Elsewhere;
  return (
    <div className="wk-root">
      <TopBar />
      <main className="wk-main">
        <Page key={page + (q.id ?? '')} />
      </main>
      <footer className="wk-foot">
        <Mark ground="light" className="wk-foot-mark wk-on-light" />
        <Mark ground="dark" className="wk-foot-mark wk-on-dark" />
        <a href="#privacy" onClick={(e) => e.preventDefault()}>
          Privacy policy
        </a>
        <button type="button" onClick={() => toast('The feedback form opens here')}>
          Send feedback
        </button>
      </footer>
      <Tabs className="wk-bottom" />
    </div>
  );
}
