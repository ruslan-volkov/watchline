// PROTOTYPE, throwaway: the pieces every setup must place (issue #465).
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { useMenu } from '../lib/useMenu';
import { friendRequests, type LinkedPage, type Page, pageNames, recommendations } from './data';

export interface Nav {
  page: Page;
  query: string;
  guest: boolean;
  go: (page: Page) => void;
  search: (query: string) => void;
  openFeedback: () => void;
}

export const NavContext = createContext<Nav | null>(null);
export function useNav() {
  const nav = useContext(NavContext);
  if (!nav) throw new Error('No NavContext');
  return nav;
}

export const primary: LinkedPage[] = ['watchlist', 'library'];
export const social: LinkedPage[] = ['friends', 'recommendations'];
export const linked = [...primary, ...social];

export function useCount(page: Page) {
  const { guest } = useNav();
  if (guest) return 0;
  if (page === 'friends') return friendRequests.length;
  if (page === 'recommendations') return recommendations.filter((r) => r.unseen).length;
  return 0;
}

const paths: Record<string, React.ReactNode> = {
  home: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  watchlist: <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" />,
  library: <path d="M4 4v16M9 4v16M13.5 4.8l5 14.8M4 4h5v16H4z" />,
  friends: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500" />
    </>
  ),
  recommendations: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.500" />
      <path d="M15.500 15.500L21 21" />
    </>
  ),
  feedback: (
    <path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
  ),
};

export function Icon({ name, className = 'size-6' }: { name: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export function Count({ page, className = '' }: { page: Page; className?: string }) {
  const count = useCount(page);
  if (!count) return null;
  return (
    <span
      className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-[5px] text-[11px] leading-none font-bold tracking-normal text-accentText ${className}`}
    >
      {count}
    </span>
  );
}

export function PageLink({
  page,
  className,
  children,
}: {
  page: Page;
  className?: string;
  children?: React.ReactNode;
}) {
  const nav = useNav();
  const count = useCount(page);
  return (
    <button
      type="button"
      onClick={() => nav.go(page)}
      aria-current={nav.page === page ? 'page' : undefined}
      aria-label={count ? `${pageNames[page]}, ${count} new` : pageNames[page]}
      className={`cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentInk ${className ?? ''}`}
    >
      {children ?? pageNames[page]}
    </button>
  );
}

export function Brand({ mark = false, className = '' }: { mark?: boolean; className?: string }) {
  return (
    <PageLink page="home" className={`shrink-0 ${className}`}>
      {mark ? (
        <img src="/favicon.svg" alt="" className="size-8 rounded-[8px]" />
      ) : (
        <>
          <img src="/logo-on-light-amber-small.svg" alt="" className="h-6 dark:hidden" />
          <img src="/logo-on-dark-transparent-small.svg" alt="" className="hidden h-6 dark:block" />
        </>
      )}
    </PageLink>
  );
}

export function BrandAnyWidth() {
  return (
    <>
      <Brand mark className="md:hidden" />
      <Brand className="hidden md:block" />
    </>
  );
}

export function SearchBox({
  className = '',
  children,
  placeholder = 'Search for a movie or series',
}: {
  className?: string;
  children?: React.ReactNode;
  placeholder?: string;
}) {
  const nav = useNav();
  return (
    <search
      className={`flex min-w-0 items-center gap-sm rounded border border-controlBorder bg-surfaceAlt px-md focus-within:outline-2 focus-within:outline-accent ${className}`}
    >
      <Icon name="search" className="size-5 text-textMeta" />
      <input
        id="prototype-search"
        type="search"
        aria-label="Search for a movie or series"
        value={nav.query}
        onFocus={() => nav.page !== 'search' && nav.query && nav.search(nav.query)}
        onChange={(event) => nav.search(event.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent py-sm text-textPrimary outline-none placeholder:text-textMeta"
      />
      {children}
    </search>
  );
}

export function FeedbackButton({ iconOnly = false }: { iconOnly?: boolean }) {
  const { openFeedback } = useNav();
  return (
    <button
      type="button"
      onClick={openFeedback}
      aria-label="Send feedback"
      title={iconOnly ? 'Send feedback' : undefined}
      className="flex h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center gap-sm rounded-full px-sm text-sm font-semibold text-textSecondary hover:bg-surfaceAlt hover:text-textPrimary"
    >
      <Icon name="feedback" className="size-5" />
      {iconOnly ? null : <span className="hidden whitespace-nowrap lg:inline">Send feedback</span>}
    </button>
  );
}

export function Account({ up = false, name = false }: { up?: boolean; name?: boolean }) {
  const nav = useNav();
  const { open, menu, panelId, toggle, close } = useMenu();
  const user = nav.guest ? 'Guest' : 'camille';
  const item =
    'cursor-pointer rounded-[8px] px-md py-sm text-left font-semibold hover:bg-surfaceAlt';
  return (
    <div ref={menu} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Account menu, ${user}`}
        onClick={toggle}
        className="flex cursor-pointer items-center gap-sm rounded-full font-semibold"
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-[#2B1433] text-[#F5C518]">
          {user[0]?.toUpperCase()}
        </span>
        {name ? user : null}
      </button>
      {open ? (
        <div
          id={panelId}
          className={`absolute z-50 flex w-52 flex-col rounded border border-border bg-surface p-sm shadow-lg ${up ? 'bottom-full left-0 mb-sm' : 'top-full right-0 mt-sm'}`}
        >
          <p className="px-md py-sm text-sm text-textMeta">{user}</p>
          {nav.guest ? (
            <button type="button" className={item}>
              Sign up
            </button>
          ) : null}
          <button
            type="button"
            className={item}
            onClick={() => {
              close();
              nav.go('settings');
            }}
          >
            Settings
          </button>
          <button type="button" className={`${item} text-danger`}>
            {nav.guest ? 'End trial' : 'Sign out'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function PrivacyLink({ className = '' }: { className?: string }) {
  return (
    <PageLink page="privacy" className={`text-sm text-textSecondary underline ${className}`}>
      Privacy policy
    </PageLink>
  );
}

export function Footer({ className = '' }: { className?: string }) {
  return (
    <footer className={`mx-auto max-w-5xl px-screenPadding py-lg ${className}`}>
      <PrivacyLink />
    </footer>
  );
}

export function GuestBanner() {
  const { guest } = useNav();
  if (!guest) return null;
  return (
    <aside className="border-b border-border bg-surfaceAlt px-screenPadding py-xs text-center text-sm text-textSecondary">
      You're trying Ostensibly as a guest.{' '}
      <span className="font-semibold text-accentInk">Sign up to keep your lists</span>
    </aside>
  );
}

export function FeedbackPanel({ close }: { close: () => void }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [sent, setSent] = useState(false);
  useEffect(() => field.current?.focus(), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [close]);
  return (
    <aside
      aria-label="Send feedback"
      className="fixed inset-y-0 right-0 z-[60] flex w-[360px] max-w-full flex-col gap-md border-l border-border bg-surface p-lg shadow-lg"
    >
      <h2 className="text-xl font-bold">Send feedback</h2>
      <textarea
        ref={field}
        rows={6}
        aria-label="Your feedback"
        className="rounded border border-controlBorder bg-bg p-md"
      />
      <div className="flex gap-sm">
        <button
          type="button"
          onClick={() => setSent(true)}
          className="cursor-pointer rounded bg-accent px-lg py-sm font-bold text-accentText"
        >
          {sent ? 'Not sent: prototype' : 'Send'}
        </button>
        <button type="button" onClick={close} className="cursor-pointer px-md font-semibold">
          Close
        </button>
      </div>
    </aside>
  );
}
