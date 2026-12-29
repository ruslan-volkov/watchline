// PROTOTYPE, throwaway: H, "Orbit II" (issue #459, round 2). D's dotted spiral as the grammar, with
// Matinee's Media page; on the spiral a dot is a day, not a title, so a busy day is one dot.
//
// The three open questions:
// 1. Lists keep a switch: capsule rows (the default) or posters, both with Progress as dots. A view
//    that holds one Status draws the Status control quietly; the mixed ones keep its colours.
// 2. Media is Matinee's layout: the poster and the entry as one sticky column on the left; the title,
//    facts, overview and Seasons on the right. Seasons fold, the one in progress open, with "Open
//    all". An Episode is a row whose checkbox is a dot. Under 900px it stacks.
// 3. The Library's counters are four dots of the fading arm, each 1.2 times smaller than the one
//    before, at the top of Lists.
//
// Several releases on one day: Home's arm, its panel, Out now, Coming up and the month view all
// group by date (see Home.tsx). Same-day titles go by name, at one size.
//
// Navigation, as D: a floating aubergine pill at the top on a desktop (logo, the four pages by
// name, the two counts as yellow dots, Media Search, Send feedback, the account). Under 900px the
// page names move to a floating pill at the bottom, with icons, names and the counts. The account
// menu holds the "Layout" choice: Standard or Console.
import './style.css';

import type { ComponentType } from 'react';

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
import { Count, Icon, Switch, TitleRow } from './parts';

const pages: [string, string, number?][] = [
  ['home', 'Home'],
  ['lists', 'Lists'],
  ['friends', 'Friends', navCounts.friends],
  ['recommendations', 'Recommendations', navCounts.recommendations],
];

function PageLinks({ className }: { className: string }) {
  const { page, go } = useNav();
  return (
    <nav aria-label="Pages" className={className}>
      {pages.map(([key, name, count]) => (
        <button
          key={key}
          type="button"
          aria-current={page === key ? 'page' : undefined}
          onClick={() => go(key)}
          className="o-nav__link"
        >
          <Icon name={key} />
          <span>{name}</span>
          {count ? (
            <Count>
              {count}
              <span className="o-sr"> new</span>
            </Count>
          ) : null}
        </button>
      ))}
    </nav>
  );
}

function Navigation() {
  const { page, go, set, q, toast } = useNav();
  const { open, menu, panelId, toggle } = useMenu();
  const search = (text: string) =>
    page === 'search' ? set({ q: text }) : go('search', { q: text });
  return (
    <>
      <header className="o-top">
        <div className="o-top__pill o-night">
          <button
            type="button"
            aria-label="Ostensibly, home"
            onClick={() => go('home')}
            className="o-logo"
          >
            <img src={logoFiles.onDarkSmall} alt="" className="o-logo__written" />
            <Mark className="o-logo__mark" />
          </button>
          <PageLinks className="o-nav o-nav--top" />
          <search className="o-search">
            <Icon name="search" />
            <input
              type="search"
              aria-label="Search for a movie or series"
              placeholder="Search movies and series"
              value={page === 'search' ? (q.q ?? '') : ''}
              onKeyDown={(e) => e.key === 'Enter' && page !== 'search' && search('')}
              onChange={(e) => search(e.target.value)}
            />
          </search>
          <button
            type="button"
            aria-label="Send feedback"
            onClick={() => toast('The feedback form opens here')}
            className="o-top__feedback"
          >
            <Icon name="feedback" />
            <span>Send feedback</span>
          </button>
          <div ref={menu} className="o-menu">
            <button
              type="button"
              aria-label={`Account menu, ${person.username}`}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={toggle}
              className="o-account"
            >
              {person.initial}
            </button>
            {open ? (
              <div id={panelId} className="o-menu__panel o-menu__panel--account o-base">
                <p>
                  <b>{person.username}</b>
                </p>
                <div className="o-layout">
                  <p aria-hidden="true" className="o-layout__name">
                    Layout
                  </p>
                  <Switch<'standard' | 'console'>
                    label="Layout"
                    options={{ standard: { name: 'Standard' }, console: { name: 'Console' } }}
                    value="standard"
                    pick={(layout) => layout === 'console' && set({ mode: 'console' })}
                  />
                  <p className="o-quiet">Console is the dense one: a side bar and tables.</p>
                </div>
                <p>Today's fields and Sign out</p>
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <PageLinks className="o-nav o-nav--bottom o-night" />
    </>
  );
}

function Search() {
  const { q } = useNav();
  const items = useItems();
  const text = (q.q ?? '').trim();
  const found = searchTitles(items, text);
  return (
    <>
      <div className="o-pagehead">
        <div>
          <p className="o-accent">{text ? 'Media Search' : 'Nothing typed yet, so'}</p>
          <h1 className="o-h1">
            {text ? `Results for “${text}”` : 'Trending this week'} <Count>{found.length}</Count>
          </h1>
        </div>
      </div>
      {found.length ? (
        <ul className="o-results">
          {found.map((item) => (
            <TitleRow key={item.id} item={item} />
          ))}
        </ul>
      ) : (
        <p className="o-quiet o-empty">Only {items.length} titles here. Try “the” or “dune”.</p>
      )}
    </>
  );
}

function Later() {
  const { page } = useNav();
  const [, name, count] = pages.find(([key]) => key === page) ?? pages[2];
  return (
    <section className="o-hero o-hero--empty o-night">
      <Mark className="o-hero__mark" />
      <div className="o-hero__text">
        <p className="o-accent o-hero__eyebrow">Coming to the web</p>
        <h1 className="o-hero__title">
          {name} {count ? <Count>{count}</Count> : null}
        </h1>
        <p className="o-hero__line">On the phone app for now, and coming to the web.</p>
      </div>
    </section>
  );
}

/** H's navigation, Media, Media Search and footer around any Home and Lists (round 3's options). */
export function Shell({ Home, Lists }: { Home: ComponentType; Lists: ComponentType }) {
  const { page, q } = useNav();
  const Page = { home: Home, lists: Lists, media: Media, search: Search }[page] ?? Later;
  return (
    <div className="o-root">
      <Navigation />
      <main className="o-main" key={page + (q.id ?? '')}>
        <Page />
      </main>
      <footer className="o-foot">
        <Mark ground="light" className="o-foot__mark o-foot__mark--light" />
        <Mark className="o-foot__mark o-foot__mark--dark" />
        <a href="#privacy-policy" onClick={(e) => e.preventDefault()}>
          Privacy policy
        </a>
      </footer>
    </div>
  );
}

export default function OrbitTwo() {
  return <Shell Home={Home} Lists={Lists} />;
}
