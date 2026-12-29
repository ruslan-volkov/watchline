// PROTOTYPE, throwaway: eight places for the web app's page links (issue #465).
import { useEffect, useState } from 'react';

import { type Page, pageNames } from './data';
import { Main, PageBody } from './pages';
import {
  Account,
  Brand,
  BrandAnyWidth,
  Count,
  FeedbackButton,
  Footer,
  GuestBanner,
  Icon,
  linked,
  PageLink,
  PrivacyLink,
  primary,
  SearchBox,
  social,
  useNav,
} from './parts';

const withHome: Page[] = ['home', ...linked];

function Tools() {
  return (
    <div className="flex shrink-0 items-center gap-xs">
      <FeedbackButton />
      <Account />
    </div>
  );
}

/* 1. Masthead */
function Masthead() {
  const { page } = useNav();
  const [small, setSmall] = useState(false);
  useEffect(() => {
    // Two thresholds, so the header's own change of height can't flip it back.
    const onScroll = () => setSmall((was) => (was ? window.scrollY > 8 : window.scrollY > 140));
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <>
      <header className="sticky top-0 z-30 bg-bg">
        <div className="mx-auto flex max-w-5xl items-center gap-md px-screenPadding pt-md">
          <BrandAnyWidth />
          <SearchBox className="ml-auto flex-1 md:max-w-[340px]" />
          <Tools />
        </div>
        <nav
          aria-label="Pages"
          className={`mx-auto flex max-w-5xl flex-wrap items-baseline gap-x-md px-screenPadding font-bold tracking-tight transition-[font-size] duration-150 md:gap-x-lg ${small ? 'py-sm text-[17px] md:text-[22px]' : 'pt-md pb-sm text-[25px] leading-tight md:pt-xl md:text-[46px]'}`}
        >
          {linked.map((p) => (
            <PageLink
              key={p}
              page={p}
              className={`flex items-start gap-[3px] ${page === p ? 'text-textPrimary' : 'text-textMeta/55 hover:text-textSecondary'}`}
            >
              {pageNames[p]}
              <Count page={p} className={small ? '' : 'md:mt-sm'} />
            </PageLink>
          ))}
        </nav>
        <div className="border-b border-border" />
      </header>
      <GuestBanner />
      <Main title={!(linked as Page[]).includes(page)} />
      <Footer />
    </>
  );
}

/* 2. Floating dock */
function Dock() {
  const { page } = useNav();
  return (
    <>
      <GuestBanner />
      <div className="mx-auto flex max-w-5xl items-center justify-between px-screenPadding pt-md">
        <BrandAnyWidth />
        <Tools />
      </div>
      <Main />
      <Footer className="pb-40 md:pb-32" />
      <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-md">
        <div className="flex w-full max-w-[420px] flex-col gap-xs rounded-[28px] border border-border bg-surface/90 p-[6px] shadow-[0_8px_30px_rgba(0,0,0,.22)] backdrop-blur-md md:w-auto md:max-w-none md:flex-row md:items-center">
          <SearchBox
            placeholder="Search"
            className="rounded-full md:order-2 md:w-52 md:transition-[width] md:focus-within:w-80"
          />
          <nav aria-label="Pages" className="flex justify-between md:gap-xs">
            {withHome.map((p) => (
              <PageLink
                key={p}
                page={p}
                className={`relative flex h-11 flex-1 items-center justify-center gap-sm rounded-full px-md font-semibold ${page === p ? 'bg-surfaceAlt text-accentInk' : 'text-textSecondary hover:text-textPrimary'}`}
              >
                <Icon name={p} />
                <span className="hidden text-sm lg:inline">{pageNames[p]}</span>
                <Count page={p} className="absolute top-0 right-1 lg:static" />
              </PageLink>
            ))}
          </nav>
        </div>
      </div>
    </>
  );
}

/* 3. Deck */
const deck: Page[] = ['home', 'watchlist', 'library'];

function useWide(px: number) {
  const query = `(min-width: ${px}px)`;
  const [wide, setWide] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const update = () => setWide(list.matches);
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return wide;
}

function Deck() {
  const { page } = useNav();
  const allThree = useWide(1100) && deck.includes(page);
  const open = (p: Page) => p === page || (allThree && deck.includes(p));
  const columns: Page[] = [...withHome, ...(withHome.includes(page) ? [] : [page])];
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-md border-b border-border px-screenPadding py-sm">
        <BrandAnyWidth />
        <SearchBox className="flex-1 md:mx-auto md:max-w-[480px]" />
        <Tools />
      </header>
      <GuestBanner />
      <nav
        aria-label="Pages"
        className="flex justify-between border-b border-border px-md md:hidden"
      >
        {withHome.map((p) => (
          <PageLink
            key={p}
            page={p}
            className={`relative flex items-center gap-xs border-b-2 px-xs py-md text-[15px] font-semibold ${page === p ? 'border-accent' : 'border-transparent text-textMeta'}`}
          >
            {deck.includes(p) ? pageNames[p] : <Icon name={p} className="size-5" />}
            <Count page={p} />
          </PageLink>
        ))}
      </nav>
      <div className="flex min-h-0 flex-1">
        {columns.map((p) =>
          open(p) ? (
            <section
              key={p}
              aria-label={pageNames[p]}
              className="flex min-w-0 flex-1 flex-col border-r border-border"
            >
              {withHome.includes(p) ? (
                <PageLink
                  page={p}
                  className={`hidden items-center gap-sm border-b-2 px-lg py-md text-left text-lg font-bold md:flex ${page === p ? 'border-accent' : 'border-transparent text-textSecondary hover:text-textPrimary'}`}
                >
                  {pageNames[p]}
                  <Count page={p} />
                </PageLink>
              ) : null}
              <div className="flex-1 overflow-y-auto px-lg py-md">
                <div className="mx-auto max-w-3xl">
                  <PageBody page={p} title={!withHome.includes(p)} />
                  <PrivacyLink className="mt-xl block md:hidden" />
                </div>
              </div>
            </section>
          ) : (
            <PageLink
              key={p}
              page={p}
              className="hidden w-12 shrink-0 flex-col items-center gap-sm border-r border-border bg-surfaceAlt/60 py-md font-bold text-textSecondary hover:bg-surfaceAlt hover:text-textPrimary md:flex"
            >
              <Count page={p} />
              <span className="[writing-mode:vertical-rl]">{pageNames[p]}</span>
            </PageLink>
          ),
        )}
      </div>
      <div className="hidden border-t border-border px-screenPadding py-xs md:block">
        <PrivacyLink />
      </div>
    </div>
  );
}

/* 4. Edge tabs */
function EdgeTabs() {
  const { page } = useNav();
  const tab = (p: Page) => (
    <PageLink
      key={p}
      page={p}
      className={`flex w-full flex-auto items-center justify-center gap-sm rounded-r-[12px] border border-l-0 py-sm text-[13px] font-bold [writing-mode:vertical-rl] md:text-[15px] ${
        page === p
          ? 'border-accent bg-accent text-accentText'
          : 'border-border bg-surfaceAlt text-textSecondary hover:text-textPrimary'
      }`}
    >
      <span className="rotate-180">{pageNames[p]}</span>
      <Count
        page={p}
        className={`[writing-mode:horizontal-tb] ${page === p ? 'bg-bg! text-textPrimary!' : ''}`}
      />
    </PageLink>
  );
  return (
    <div className="pl-[34px] md:pl-[52px]">
      <nav
        aria-label="Pages"
        className="fixed top-0 bottom-0 left-0 z-40 flex w-[32px] flex-col gap-[3px] py-sm md:w-[46px] md:py-lg"
      >
        {(['home', ...primary] as Page[]).map(tab)}
        <div className="h-3 shrink-0" />
        {social.map(tab)}
      </nav>
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-5xl items-center gap-md px-screenPadding py-sm">
          <BrandAnyWidth />
          <SearchBox className="flex-1" />
          <Tools />
        </div>
      </header>
      <GuestBanner />
      <Main />
      <Footer />
    </div>
  );
}

/* 5. Links inside the search field */
function SearchLinks() {
  const { page, query } = useNav();
  const typing = query !== '';
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-md px-screenPadding py-sm">
          <BrandAnyWidth />
          <div className="order-3 w-full md:order-none md:w-auto md:flex-1">
            <SearchBox placeholder="Search" className="pr-[5px]! rounded-full">
              <nav aria-label="Pages" className="flex gap-xs">
                {linked.map((p) => (
                  <PageLink
                    key={p}
                    page={p}
                    className={`flex h-9 items-center gap-xs rounded-full border px-[9px] text-sm font-semibold ${page === p ? 'border-textPrimary bg-textPrimary text-bg' : 'border-border bg-surface text-textSecondary hover:text-textPrimary'}`}
                  >
                    <Icon name={p} className={typing ? 'size-4' : 'size-4 lg:hidden'} />
                    {typing ? null : <span className="hidden lg:inline">{pageNames[p]}</span>}
                    <Count page={p} />
                  </PageLink>
                ))}
              </nav>
            </SearchBox>
          </div>
          <div className="ml-auto md:ml-0">
            <Tools />
          </div>
        </div>
      </header>
      <GuestBanner />
      <Main />
      <Footer />
    </>
  );
}

/* 6. Icon rail */
function BottomBar({ labels }: { labels: boolean }) {
  const { page } = useNav();
  return (
    <nav
      aria-label="Pages"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {withHome.map((p) => (
        <PageLink
          key={p}
          page={p}
          className={`relative flex h-14 min-w-0 flex-auto flex-col items-center justify-center gap-[2px] ${page === p ? 'text-accentInk' : 'text-textMeta'}`}
        >
          <Icon name={p} />
          {labels ? <span className="text-[10px] font-semibold">{pageNames[p]}</span> : null}
          <Count page={p} className="absolute top-[3px] left-1/2 ml-1" />
        </PageLink>
      ))}
    </nav>
  );
}

function IconRail() {
  const { page } = useNav();
  const rail = (p: Page) => (
    <PageLink
      key={p}
      page={p}
      className={`group relative flex size-12 items-center justify-center rounded-[14px] ${page === p ? 'bg-surfaceAlt text-accentInk' : 'text-textMeta hover:bg-surfaceAlt hover:text-textPrimary'}`}
    >
      <Icon name={p} />
      <Count page={p} className="absolute top-0 right-0" />
      <span className="pointer-events-none absolute left-full ml-sm hidden rounded-[8px] bg-textPrimary px-sm py-xs text-sm font-semibold whitespace-nowrap text-bg group-hover:block group-focus-visible:block">
        {pageNames[p]}
      </span>
    </PageLink>
  );
  return (
    <div className="md:pl-[72px]">
      <div className="fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col items-center gap-sm border-r border-border bg-surface py-md md:flex">
        <Brand mark className="mb-md" />
        <nav aria-label="Pages" className="flex flex-col gap-sm">
          {primary.map(rail)}
          <div className="mx-sm border-t border-border" />
          {social.map(rail)}
        </nav>
        <div className="mt-auto flex flex-col items-center gap-sm">
          <FeedbackButton iconOnly />
          <Account up />
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-5xl items-center gap-md px-screenPadding py-sm">
          <Brand mark className="md:hidden" />
          <SearchBox className="flex-1" />
          <div className="md:hidden">
            <Tools />
          </div>
        </div>
      </header>
      <GuestBanner />
      <Main />
      <Footer className="pb-24 md:pb-lg" />
      <BottomBar labels={false} />
    </div>
  );
}

/* 7. Sidebar */
function Sidebar() {
  const { page } = useNav();
  const row = (p: Page) => (
    <PageLink
      key={p}
      page={p}
      className={`flex items-center gap-md rounded-[12px] px-md py-sm text-left font-semibold ${page === p ? 'bg-surfaceAlt text-textPrimary' : 'text-textSecondary hover:bg-surfaceAlt/60 hover:text-textPrimary'}`}
    >
      <Icon name={p} className="size-5" />
      <span className="flex-1">{pageNames[p]}</span>
      <Count page={p} />
    </PageLink>
  );
  return (
    <div className="md:pl-[248px]">
      <div className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col gap-lg border-r border-border bg-surface p-md md:flex">
        <Brand className="px-md pt-sm" />
        <nav aria-label="Pages" className="flex flex-col gap-xs">
          {primary.map(row)}
          <div className="h-3" />
          {social.map(row)}
        </nav>
        <div className="mt-auto flex flex-col gap-md">
          <PrivacyLink className="px-md text-left" />
          <div className="flex items-center justify-between border-t border-border pt-md">
            <Account up name />
            <FeedbackButton iconOnly />
          </div>
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-5xl items-center gap-md px-screenPadding py-sm">
          <Brand mark className="md:hidden" />
          <SearchBox className="flex-1" />
          <div className="md:hidden">
            <Tools />
          </div>
        </div>
      </header>
      <GuestBanner />
      <Main />
      <Footer className="pb-24 md:hidden" />
      <BottomBar labels />
    </div>
  );
}

/* 8. Top tabs */
function TopTabs() {
  const { page } = useNav();
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-md px-screenPadding pt-sm md:gap-x-lg md:pt-0">
          <BrandAnyWidth />
          <nav
            aria-label="Pages"
            className="order-3 flex w-full justify-between md:order-none md:w-auto md:gap-lg"
          >
            {linked.map((p) => (
              <PageLink
                key={p}
                page={p}
                className={`-mb-px flex items-center gap-[4px] border-b-2 py-md text-[13.5px] font-semibold md:py-lg md:text-[15px] ${page === p ? 'border-accent text-textPrimary' : 'border-transparent text-textSecondary hover:text-textPrimary'}`}
              >
                {pageNames[p]}
                <Count page={p} />
              </PageLink>
            ))}
          </nav>
          <SearchBox className="flex-1" placeholder="Search" />
          <Tools />
        </div>
      </header>
      <GuestBanner />
      <Main />
      <Footer />
    </>
  );
}

export const setups = [
  { name: 'Masthead', Setup: Masthead },
  { name: 'Floating dock', Setup: Dock },
  { name: 'Deck', Setup: Deck },
  { name: 'Edge tabs', Setup: EdgeTabs },
  { name: 'Links inside the search field', Setup: SearchLinks },
  { name: 'Icon rail', Setup: IconRail },
  { name: 'Sidebar (baseline)', Setup: Sidebar },
  { name: 'Top tabs', Setup: TopTabs },
];
