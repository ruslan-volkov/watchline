import { Tabs } from '@base-ui/react/tabs';
import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useAnalytics,
  useEntryOutlook,
  useProgressForEntries,
  useSeasonProgress,
  useSession,
  useWatchEntries,
} from '@watchline/client';
import {
  type EntryWithMedia,
  library,
  LIBRARY_VIEWS,
  libraryCounters,
  type LibraryView,
} from '@watchline/domain';
import { cn } from 'cn';
import { announce } from '../announce/announcements';
import { useAnnouncement } from '../announce/useAnnouncement';
import { Count } from '../home/Heading';
import { Marking } from '../mark/Marking';
import { SEARCH_PATH } from '../search/searchParams';
import { PageTitle } from '../standalone/StandalonePage';
import { Counters } from './Counters';
import { LeavingFocus } from './LeavingFocus';
import { LibraryControls } from './LibraryControls';
import type { LibraryPageChoice } from './libraryParams';
import { useTabInView } from './useTabInView';
import { LibraryTitles } from './LibraryTitles';

interface ChoiceProps {
  choice: LibraryPageChoice;
  onChoice: (choice: LibraryPageChoice) => void;
}

const NO_ENTRIES: EntryWithMedia[] = [];
const PANEL_TITLE = 'library-view-title';
const outlined =
  'inline-flex min-h-10 items-center rounded-full border-2 border-input px-4 font-semibold hover:bg-accent';

function Empty({
  choice,
  viewHasTitles,
  onShowAll,
}: {
  choice: LibraryPageChoice;
  viewHasTitles: boolean;
  onShowAll: () => void;
}) {
  const { t } = useTranslation();
  if (choice.filter !== 'all' && viewHasTitles) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">
          {t(`library.emptyFiltered.${choice.filter}`, {
            view: t(`library.view.${choice.view}`),
          })}
        </p>
        <button type="button" onClick={onShowAll} className={outlined}>
          {t('library.showAll')}
        </button>
      </div>
    );
  }
  return <p className="text-muted-foreground">{t(`library.empty.${choice.view}`)}</p>;
}

function EmptyLibrary() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="font-bold">{t('library.emptyLibrary')}</p>
      <p className="text-muted-foreground">{t('library.emptyLibraryHint')}</p>
      <Link to={SEARCH_PATH} className={outlined}>
        {t('library.findTitle')}
      </Link>
    </div>
  );
}

function Shelf({ entries, choice, onChoice }: ChoiceProps & { entries: EntryWithMedia[] }) {
  const { t, i18n } = useTranslation();
  const { view, filter, sort, layout } = choice;
  const ids = useMemo(() => entries.map((e) => e.id), [entries]);
  const marks = useProgressForEntries(ids);
  const counters = useMemo(() => libraryCounters(entries, marks.data ?? []), [entries, marks.data]);
  const shown = useMemo(
    () => library(entries, { view, filter, sort }, i18n.language),
    [entries, view, filter, sort, i18n.language],
  );
  const unfiltered = useMemo(
    () => library(entries, { view, filter: 'all', sort }, i18n.language).counts,
    [entries, view, sort, i18n.language],
  );
  const progressOf = useSeasonProgress(shown.entries);
  const outlookOf = useEntryOutlook(shown.entries);
  const shownText = t('library.shown', { count: shown.entries.length });
  const latestShown = useRef(shownText);
  latestShown.current = shownText;
  // biome-ignore lint/correctness/useExhaustiveDependencies: announced when the view or filter changes, so an action's own announcement isn't replaced when its title leaves
  useEffect(() => announce(latestShown.current), [view, filter]);

  const tabs = useTabInView(view);
  const change = (next: Partial<LibraryPageChoice>) => onChoice({ ...choice, ...next });

  return (
    <div className="flex flex-col">
      <Counters counters={counters} />
      <PageTitle>{t('library.title')}</PageTitle>
      <Tabs.Root
        value={view}
        onValueChange={(next: LibraryView) => change({ view: next, sort: 'changed' })}
        className="mt-5 max-[599px]:mt-2"
      >
        <Tabs.List
          ref={tabs}
          aria-label={t('library.views')}
          className="flex gap-1 border-b-2 border-border pb-2 max-[599px]:no-scrollbar max-[599px]:-mx-(--page-pad) max-[599px]:overflow-x-auto max-[599px]:overscroll-x-contain max-[599px]:px-(--page-pad) max-[599px]:pt-1 min-[600px]:flex-wrap"
        >
          {LIBRARY_VIEWS.map((one) => (
            <Tabs.Tab
              key={one}
              value={one}
              className={cn(
                'relative inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3.5 font-bold whitespace-nowrap hover:bg-accent',
                'data-active:bg-primary data-active:text-primary-foreground',
              )}
            >
              {t(`library.view.${one}`)}
              <Count
                count={shown.counts[one]}
                spoken={t('library.countSpoken', { count: shown.counts[one] })}
              />
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <LibraryControls
          filter={filter}
          sort={sort}
          layout={layout}
          onFilter={(next) => change({ filter: next })}
          onSort={(next) => change({ sort: next })}
          onLayout={(next) => change({ layout: next })}
        />
        <Tabs.Panel value={view}>
          <section aria-labelledby={PANEL_TITLE}>
            <h2 id={PANEL_TITLE} className="sr-only">
              {t(`library.view.${view}`)}
            </h2>
            {entries.length === 0 ? (
              <EmptyLibrary />
            ) : shown.entries.length === 0 ? (
              <Empty
                choice={choice}
                viewHasTitles={unfiltered[view] > 0}
                onShowAll={() => change({ filter: 'all' })}
              />
            ) : (
              <LibraryTitles
                entries={shown.entries}
                view={view}
                layout={layout}
                progressOf={progressOf}
                outlookOf={outlookOf}
                labelledBy={PANEL_TITLE}
              />
            )}
          </section>
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  );
}

function SignedIn(props: ChoiceProps) {
  const { t } = useTranslation();
  const entries = useWatchEntries();
  useAnnouncement(entries.isPending ? t('library.loading') : null);
  if (entries.isError) {
    return (
      <>
        <PageTitle>{t('library.title')}</PageTitle>
        <div role="alert" className="mt-5 flex flex-col items-start gap-3">
          <p className="text-muted-foreground">{t('library.failed')}</p>
          <button type="button" onClick={() => void entries.refetch()} className={outlined}>
            {t('library.retry')}
          </button>
        </div>
      </>
    );
  }
  if (entries.isPending) {
    return (
      <>
        <PageTitle>{t('library.title')}</PageTitle>
        <div
          aria-hidden="true"
          data-skeleton=""
          className="mt-5 h-40 animate-pulse rounded-[30px] bg-muted"
        />
      </>
    );
  }
  return (
    <Marking surface="library">
      <LeavingFocus>
        <Shelf entries={entries.data} {...props} />
      </LeavingFocus>
    </Marking>
  );
}

export function LibraryPage({ choice, onChoice }: ChoiceProps) {
  const session = useSession();
  const track = useAnalytics();
  const props: ChoiceProps = {
    choice,
    onChoice: (next) => {
      if (next.view !== choice.view) track('view_changed', { page: 'library', view: next.view });
      onChoice(next);
    },
  };
  return (
    <main className="w-full py-5">
      {session ? <SignedIn {...props} /> : <Shelf entries={NO_ENTRIES} {...props} />}
    </main>
  );
}
