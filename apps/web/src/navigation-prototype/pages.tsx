// PROTOTYPE, throwaway: rough pages, only there to judge the navigation around them (issue #465).
import { useState } from 'react';

import {
  type Entry,
  entries,
  friendRequests,
  friends,
  type Page,
  pageNames,
  recommendations,
  type Status,
  statusNames,
  timeline,
} from './data';
import { useNav } from './parts';

const statusClasses: Record<Status, string> = {
  plan_to_watch: 'bg-status-plan_to_watch-bg text-status-plan_to_watch-fg',
  watching: 'bg-status-watching-bg text-status-watching-fg',
  completed: 'bg-status-completed-bg text-status-completed-fg',
  dropped: 'bg-status-dropped-bg text-status-dropped-fg',
};

function Poster({
  title,
  hue,
  className = 'h-18 w-12 text-[8px]',
}: {
  title: string;
  hue: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        background: `linear-gradient(160deg, hsl(${hue} 38% 42%), hsl(${hue + 25} 45% 20%))`,
      }}
      className={`flex shrink-0 items-end overflow-hidden rounded-[8px] p-[5px] leading-tight font-bold text-white ${className}`}
    >
      {title}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-xl first:mt-0">
      <h2 className="mb-sm text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Row({
  title,
  hue,
  line,
  children,
}: {
  title: string;
  hue: number;
  line: string;
  children?: React.ReactNode;
}) {
  const { go } = useNav();
  return (
    <li className="flex items-center gap-md border-b border-border py-sm last:border-0">
      <Poster title={title} hue={hue} />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => go('media')}
          className="block max-w-full cursor-pointer truncate text-left font-semibold hover:underline"
        >
          {title}
        </button>
        <p className="truncate text-sm text-textSecondary">{line}</p>
      </div>
      {children}
    </li>
  );
}

const action =
  'shrink-0 cursor-pointer rounded border border-border px-md py-xs text-sm font-semibold hover:bg-surfaceAlt';

function Mark() {
  const [marked, setMarked] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={marked}
      onClick={() => setMarked(!marked)}
      className={`${action} ${marked ? 'text-success' : ''}`}
    >
      {marked ? 'Marked' : 'Mark'}
    </button>
  );
}

function Home() {
  return (
    <>
      <Section title="Catch up">
        <ul>
          {entries.slice(0, 3).map((e) => (
            <Row key={e.title} {...e} line={e.next ?? ''}>
              <Mark />
            </Row>
          ))}
        </ul>
      </Section>
      <Section title="Timeline">
        {timeline.map((group) => (
          <div key={group.when} className="mb-md">
            <h3 className="text-sm font-semibold text-textMeta">{group.when}</h3>
            <ul>
              {group.items.map((i) => (
                <Row key={i.title} {...i} />
              ))}
            </ul>
          </div>
        ))}
      </Section>
    </>
  );
}

const describe = (e: Entry) => `${e.kind} · ${e.year}`;

function Watchlist() {
  return (
    <>
      <Section title="Now watching">
        <ul>
          {entries
            .filter((e) => e.status === 'watching')
            .map((e) => (
              <Row key={e.title} {...e} line={e.next ?? ''}>
                <span className="text-sm text-textMeta tabular-nums">
                  {e.progress?.join(' / ')}
                </span>
              </Row>
            ))}
        </ul>
      </Section>
      <Section title="Plan to watch">
        <ul>
          {entries
            .filter((e) => e.status === 'plan_to_watch' && !e.paused)
            .map((e) => (
              <Row key={e.title} {...e} line={describe(e)} />
            ))}
        </ul>
      </Section>
    </>
  );
}

function Library() {
  const [status, setStatus] = useState<Status | null>(null);
  const shown = entries.filter((e) => !status || e.status === status);
  return (
    <>
      <div className="mb-md flex flex-wrap gap-xs">
        {[null, ...(Object.keys(statusNames) as Status[])].map((s) => (
          <button
            key={s ?? 'all'}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={`cursor-pointer rounded-full border px-md py-xs text-sm font-semibold ${status === s ? 'border-textPrimary' : 'border-border text-textSecondary'}`}
          >
            {s ? statusNames[s] : 'All'}{' '}
            <span className="text-textMeta">
              {entries.filter((e) => !s || e.status === s).length}
            </span>
          </button>
        ))}
      </div>
      <ul>
        {shown.map((e) => (
          <Row
            key={e.title}
            {...e}
            line={`${describe(e)}${e.rating ? ` · ★ ${e.rating}` : ''}${e.paused ? ' · Paused' : ''}`}
          >
            <span
              className={`shrink-0 rounded px-sm py-xs text-xs font-semibold ${statusClasses[e.status]}`}
            >
              {statusNames[e.status]}
            </span>
          </Row>
        ))}
      </ul>
    </>
  );
}

function Friends() {
  const { guest } = useNav();
  if (guest) return <SignUpFor what="Add friends and see what they watch." />;
  const person =
    'flex items-center gap-md border-b border-border py-md font-semibold last:border-0';
  return (
    <>
      <Section title="Friend requests">
        <ul>
          {friendRequests.map((name) => (
            <li key={name} className={person}>
              <span className="flex-1">{name}</span>
              <button type="button" className={action}>
                Accept
              </button>
              <button type="button" className={action}>
                Decline
              </button>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Your friends">
        <ul>
          {friends.map((name) => (
            <li key={name} className={person}>
              {name}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function Recommendations() {
  const { guest } = useNav();
  if (guest) return <SignUpFor what="Get titles your friends think you'll like, and send yours." />;
  return (
    <Section title="Received">
      <ul>
        {recommendations.map((r) => (
          <Row
            key={r.title}
            title={r.title}
            hue={r.hue}
            line={`From ${r.from}${r.note ? ` · ${r.note}` : ''}`}
          >
            {r.unseen ? <span className="text-xs font-bold text-accentInk">New</span> : null}
          </Row>
        ))}
      </ul>
    </Section>
  );
}

function SignUpFor({ what }: { what: string }) {
  return (
    <div className="flex flex-col items-start gap-md">
      <p className="text-textSecondary">{what}</p>
      <button type="button" className="rounded bg-accent px-lg py-sm font-bold text-accentText">
        Sign up
      </button>
    </div>
  );
}

function Search() {
  const { query } = useNav();
  const found = entries.filter((e) => e.title.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Section title={query ? `Results for “${query}”` : 'Trending this week'}>
      {found.length ? (
        <ul>
          {(query ? found : found.slice(5, 14)).map((e) => (
            <Row key={e.title} {...e} line={describe(e)}>
              <button type="button" className={action}>
                Add
              </button>
            </Row>
          ))}
        </ul>
      ) : (
        <p className="text-textSecondary">Nothing here by that name. Try “the” or “dune”.</p>
      )}
    </Section>
  );
}

function Media() {
  return (
    <div className="flex flex-col gap-lg">
      <div className="flex gap-lg">
        <Poster title="Severance" hue={200} className="h-56 w-36 text-lg" />
        <div className="flex min-w-0 flex-col items-start gap-sm">
          <p className="text-textSecondary">Series · 2022 · Running</p>
          <span className={`rounded px-sm py-xs text-sm font-semibold ${statusClasses.watching}`}>
            Watching
          </span>
          <p className="max-w-[60ch] text-textSecondary">
            Mark leads a team whose memories have been divided between their work and personal
            lives.
          </p>
        </div>
      </div>
      <Section title="Season 2">
        <ul>
          {[
            'Hello, Ms. Cobel',
            'Goodbye, Mrs. Selvig',
            'Who Is Alive?',
            "Woe's Hollow",
            "Trojan's Horse",
            'Attila',
            'Chikhai Bardo',
            'Sweet Vitriol',
            'The After Hours',
            'Cold Harbor',
          ].map((name, i) => (
            <li key={name} className="flex items-center gap-md border-b border-border py-md">
              <span className="w-6 text-textMeta tabular-nums">{i + 1}</span>
              <span className="flex-1">{name}</span>
              <Mark />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

const Stub = ({ text }: { text: string }) => <p className="text-textSecondary">{text}</p>;

const contents: Record<Page, () => React.ReactNode> = {
  home: Home,
  watchlist: Watchlist,
  library: Library,
  friends: Friends,
  recommendations: Recommendations,
  search: Search,
  media: Media,
  settings: () => <Stub text="Profile, Preferences, NAS and Account go here." />,
  privacy: () => <Stub text="The privacy policy goes here." />,
};

export function PageBody({ page, title = true }: { page: Page; title?: boolean }) {
  const Content = contents[page];
  return (
    <>
      {title && page !== 'home' && page !== 'search' ? (
        <h1 className="mb-lg text-[26px] font-bold tracking-tight">{pageNames[page]}</h1>
      ) : null}
      <Content />
    </>
  );
}

export function Main({ title, className = '' }: { title?: boolean; className?: string }) {
  const { page } = useNav();
  return (
    <main className={`mx-auto max-w-5xl px-screenPadding py-lg ${className}`}>
      <PageBody key={page} page={page} title={title} />
    </main>
  );
}
