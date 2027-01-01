import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useAnalytics,
  useNowWatching,
  useSession,
  useTimelineItems,
  useToday,
  useWatchEntries,
} from '@watchline/client';
import { groupTimeline, hasHomeContent, type HomeRow } from '@watchline/domain';
import { useAnnouncement } from '../announce/useAnnouncement';
import { Icon } from '../icons/Icon';
import { Marking } from '../mark/Marking';
import { SEARCH_PATH } from '../search/searchParams';
import { PageTitle } from '../standalone/StandalonePage';
import { CatchUp } from './CatchUp';
import { longDate } from './dates';
import { EmptyHome } from './EmptyHome';
import { Count, SectionHeading } from './Heading';
import { homeList } from './homeList';
import type { HomeView } from './homeParams';
import { Months } from './Months';
import { Rail } from './Rail';
import { Today } from './Today';
import { Undated } from './Undated';
import { ViewSwitch } from './ViewSwitch';

const TITLE_ID = 'home-today';
const SKELETON_ROWS = ['a', 'b', 'c'];

interface ViewProps {
  view: HomeView;
  onView: (view: HomeView) => void;
}

function PageHead({ today, count, view, onView }: ViewProps & { today: string; count: number }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="mt-3.5 mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <p className="mb-1 font-accent text-muted-foreground italic">
          {longDate(i18n.language, today)}
        </p>
        <PageTitle id={TITLE_ID} tabIndex={-1} className="flex items-center gap-2">
          {view === 'month' ? t('home.byMonth') : t('home.today')}
          {count ? (
            <Count
              count={count}
              spoken={view === 'month' ? undefined : t('home.outToday', { count })}
            />
          ) : null}
        </PageTitle>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={SEARCH_PATH}
          className="inline-flex min-h-[50px] items-center gap-1.5 rounded-full border-2 border-input px-3.5 text-[13.5px] max-[389px]:px-[15px] font-bold hover:bg-accent"
        >
          <Icon name="trending" className="size-4" />
          <span className="max-[389px]:sr-only">{t('home.trending')}</span>
        </Link>
        <ViewSwitch view={view} onView={onView} />
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-3">
      {SKELETON_ROWS.map((row) => (
        <li key={row} data-skeleton="" className="h-[74px] animate-pulse rounded-[30px] bg-muted" />
      ))}
    </ul>
  );
}

function useSeasonProgressByRow() {
  const { cards } = useNowWatching();
  return useMemo(() => {
    const byMedia = new Map(cards.map((card) => [card.entry.media_id, card.seasonProgress]));
    return (row: HomeRow) => (row.mediaType === 'tv' ? (byMedia.get(row.mediaId) ?? null) : null);
  }, [cards]);
}

function Timeline({ view, onView }: ViewProps) {
  const { t } = useTranslation();
  const today = useToday();
  const entries = useWatchEntries();
  const items = useTimelineItems();
  const progressOf = useSeasonProgressByRow();
  const grouped = useMemo(() => groupTimeline(items.data ?? [], today), [items.data, today]);
  const list = useMemo(() => homeList(grouped.timeline, today), [grouped.timeline, today]);
  const loading = entries.isPending || items.isPending;
  const failed = entries.isError || items.isError;

  useAnnouncement(loading && !failed ? t('home.loading') : null);

  if (failed) {
    return (
      <main className="w-full py-5">
        <PageHead today={today} count={0} view={view} onView={onView} />
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-muted-foreground">{t('home.failed')}</p>
          <button
            type="button"
            onClick={() => {
              if (entries.isError) void entries.refetch();
              if (items.isError) void items.refetch();
            }}
            className="min-h-10 rounded-full border-2 border-input px-4 font-semibold hover:bg-accent"
          >
            {t('home.retry')}
          </button>
        </div>
      </main>
    );
  }
  if (loading) {
    return (
      <main className="w-full py-5">
        <PageHead today={today} count={0} view={view} onView={onView} />
        <Skeleton />
      </main>
    );
  }
  if (!hasHomeContent(entries.data)) return null;

  const { catchUp, undated, byMonth } = grouped;
  const onlyUndated = grouped.timeline.length === 0 && catchUp.length === 0;
  const coming = [...list.soon, ...list.later].reduce((sum, day) => sum + day.rows.length, 0);
  const outNow = list.outNow.reduce((sum, day) => sum + day.rows.length, 0);

  return (
    <Marking surface="home">
      <main className="w-full py-5">
        <PageHead
          today={today}
          count={view === 'month' ? byMonth.length : (list.today?.rows.length ?? 0)}
          view={view}
          onView={onView}
        />
        {view === 'month' ? (
          <Months items={byMonth} today={today} />
        ) : onlyUndated ? (
          <Undated rows={undated} />
        ) : (
          <div className="grid items-start gap-8 min-[900px]:grid-cols-[minmax(0,1fr)_304px]">
            <div className="@container flex min-w-0 flex-col gap-[38px]">
              <Today day={list.today} next={list.next} progressOf={progressOf} />
              {outNow ? (
                <section aria-labelledby="home-out-now">
                  <SectionHeading id="home-out-now" count={outNow}>
                    {list.today ? t('home.alsoOutNow') : t('home.outNow')}
                  </SectionHeading>
                  <Rail days={list.outNow} today={today} out progressOf={progressOf} />
                </section>
              ) : null}
              <section aria-labelledby="home-coming-up">
                <SectionHeading id="home-coming-up" count={coming}>
                  {t('home.comingUp')}
                </SectionHeading>
                {coming ? (
                  <Rail
                    days={list.soon}
                    later={list.later}
                    today={today}
                    out={false}
                    progressOf={progressOf}
                  />
                ) : (
                  <p className="text-muted-foreground">{t('home.nothingComing')}</p>
                )}
              </section>
              <Undated rows={undated} />
            </div>
            <CatchUp rows={catchUp} progressOf={progressOf} />
          </div>
        )}
      </main>
    </Marking>
  );
}

function useEmptyHome() {
  const session = useSession();
  const { data } = useWatchEntries();
  const empty = !session || (data !== undefined && !hasHomeContent(data));
  const [kept, setKept] = useState(empty);
  if (empty && !kept) setKept(true);
  const added = session && data ? data.filter((e) => e.status !== 'dropped') : [];
  return { kept, added: added.map((e) => e.media.title), leave: () => setKept(false) };
}

export function HomePage({ view, onView, visit = 0 }: ViewProps & { visit?: number }) {
  const track = useAnalytics();
  const { kept, added, leave } = useEmptyHome();
  const [lastVisit, setLastVisit] = useState(visit);
  const opened = useRef(false);
  if (visit !== lastVisit) {
    setLastVisit(visit);
    leave();
  }
  useEffect(() => {
    if (kept || !opened.current) return;
    opened.current = false;
    window.scrollTo(0, 0);
    document.getElementById(TITLE_ID)?.focus();
  }, [kept]);

  if (kept) {
    return (
      <EmptyHome
        added={added}
        onOpenHome={() => {
          opened.current = true;
          leave();
        }}
      />
    );
  }
  return (
    <Timeline
      view={view}
      onView={(next) => {
        track('view_changed', { page: 'home', view: next });
        onView(next);
      }}
    />
  );
}
