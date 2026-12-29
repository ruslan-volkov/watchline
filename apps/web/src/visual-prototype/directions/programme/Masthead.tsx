// PROTOTYPE, throwaway: the masthead, the bottom bar and the footer of the "programme" direction.
import { logoFiles, navCounts, person, useMenu, useNav } from '../../kit';
import { arrive } from './parts';

const sections = [
  { key: 'home', name: 'Home', count: 0 },
  { key: 'lists', name: 'Lists', count: 0 },
  { key: 'friends', name: 'Friends', count: navCounts.friends },
  { key: 'recommendations', name: 'Recommendations', count: navCounts.recommendations },
];

const drawings: Record<string, React.ReactNode> = {
  home: <path d="M4 5.500h16v14H4zM4 10h16M8.500 3v4M15.500 3v4" />,
  lists: <path d="M9 6h11M9 12h11M9 18h11M4 6h1.500M4 12h1.500M4 18h1.500" />,
  friends: (
    <path d="M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c0-3.800 2.700-6 6.500-6s6.500 2.200 6.500 6M15.500 4.300a3.500 3.500 0 0 1 0 6.400M18 14.600c2.200.8 3.500 2.700 3.500 5.400" />
  ),
  recommendations: <path d="M5 4h14v16.500l-7-5-7 5z" />,
  search: (
    <path d="M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.300 15.300 21 21" />
  ),
  feedback: <path d="M4 4.500h16v11.500h-9L6.500 20v-4H4z" />,
};
const Drawing = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="p-icon">
    {drawings[name]}
  </svg>
);

function Account() {
  const { open, menu, panelId, toggle, close } = useMenu();
  const { toast } = useNav();
  const pick = () => {
    close();
    toast('Not part of this prototype');
  };
  return (
    <div ref={menu} className="p-account">
      <button
        type="button"
        aria-label={`Account menu, ${person.username}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="p-initial"
      >
        {person.initial}
      </button>
      {open ? (
        <div id={panelId} className="p-menu">
          <p className="p-menu-head">{person.username}</p>
          <button type="button" onClick={pick}>
            Account settings
          </button>
          <button type="button" onClick={pick}>
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function SectionLink({ section, icon }: { section: (typeof sections)[number]; icon?: boolean }) {
  const { page, go } = useNav();
  return (
    <button
      type="button"
      aria-current={page === section.key ? 'page' : undefined}
      onClick={() => go(section.key)}
      className={icon ? 'p-tab' : 'p-section'}
    >
      {icon ? <Drawing name={section.key} /> : null}
      <span>
        {section.name}
        {section.count ? <b className="p-count">{section.count}</b> : null}
      </span>
    </button>
  );
}

export function Masthead() {
  const { page, go, toast } = useNav();
  const today = new Date();
  const search = () => {
    arrive.typing = true;
    go('search');
  };
  return (
    <>
      <header className="p-masthead">
        <p className="p-date">
          {today.toLocaleDateString('en-US', { weekday: 'long' })}
          <span>
            {today.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </span>
        </p>
        <button
          type="button"
          aria-label="Ostensibly, Home"
          onClick={() => go('home')}
          className="p-logo"
        >
          <img src={logoFiles.onLight} alt="" className="p-when-light" />
          <img src={logoFiles.onDark} alt="" className="p-when-dark" />
        </button>
        <div className="p-ear">
          <button
            type="button"
            aria-label="Media Search"
            aria-current={page === 'search' ? 'page' : undefined}
            onClick={search}
            className="p-ear-icon p-narrow"
          >
            <Drawing name="search" />
          </button>
          <button
            type="button"
            aria-label="Send feedback"
            onClick={() => toast('Not part of this prototype')}
            className="p-ear-icon"
          >
            <Drawing name="feedback" />
            <span className="p-wide">Send feedback</span>
          </button>
          <Account />
        </div>
      </header>
      <nav aria-label="Pages" className="p-sections">
        <div>
          {sections.map((s) => (
            <SectionLink key={s.key} section={s} />
          ))}
          <button
            type="button"
            aria-current={page === 'search' ? 'page' : undefined}
            onClick={search}
            className="p-section p-section-search"
          >
            <Drawing name="search" />
            <span>Search movies and series</span>
          </button>
        </div>
      </nav>
    </>
  );
}

export const TabBar = () => (
  <nav aria-label="Pages" className="p-tabs">
    {sections.map((s) => (
      <SectionLink key={s.key} section={s} icon />
    ))}
  </nav>
);

export const Footer = () => (
  <footer className="p-footer">
    <img src={logoFiles.wordAubergine} alt="Ostensibly" className="p-when-light" />
    <img src={logoFiles.wordYellow} alt="Ostensibly" className="p-when-dark" />
    <a href="https://example.com/privacy" target="_blank" rel="noreferrer">
      Privacy policy
    </a>
  </footer>
);
