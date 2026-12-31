import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useNowWatching,
  useSession,
  useTimelineItems,
  useToday,
  useWatchEntries,
} from '@watchline/client';
import { groupTimeline, hasHomeContent, type HomeRow } from '@watchline/domain';
import { useAnnouncement } from '../announce/useAnnouncement';
import { Marking } from '../mark/Marking';
import { PageTitle } from '../standalone/StandalonePage';
import { CatchUp } from './CatchUp';
import { longDate } from './dates';
import { EmptyHome } from './EmptyHome';
import { Count, SectionHeading } from './Heading';
import { homeList } from './homeList';
import { Rail } from './Rail';
import { Today } from './Today';
import { Undated } from './Undated';

const SKELETON_ROWS = ['a', 'b', 'c'];

function PageHead({ today, outToday }: { today: string; outToday: number }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="mt-3.5 mb-5">
      <p className="mb-1 font-accent text-muted-foreground italic">
        {longDate(i18n.language, today)}
      </p>
      <PageTitle id="home-today" className="flex items-center gap-2">
        {t('home.today')}
        {outToday ? (
          <Count count={outToday} spoken={t('home.outToday', { count: outToday })} />
        ) : null}
      </PageTitle>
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

function useSeasonProgress() {
  const { cards } = useNowWatching();
  return useMemo(() => {
    const byMedia = new Map(cards.map((card) => [card.entry.media_id, card.seasonProgress]));
    return (row: HomeRow) => (row.mediaType === 'tv' ? (byMedia.get(row.mediaId) ?? null) : null);
  }, [cards]);
}

function Timeline() {
  const { t } = useTranslation();
  const today = useToday();
  const entries = useWatchEntries();
  const items = useTimelineItems();
  const progressOf = useSeasonProgress();
  const grouped = useMemo(() => groupTimeline(items.data ?? [], today), [items.data, today]);
  const list = useMemo(() => homeList(grouped.timeline, today), [grouped.timeline, today]);
  const loading = entries.isPending || items.isPending;
  const failed = entries.isError || items.isError;

  useAnnouncement(loading && !failed ? t('home.loading') : null);

  if (failed) {
    return (
      <main className="w-full py-5">
        <PageHead today={today} outToday={0} />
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
        <PageHead today={today} outToday={0} />
        <Skeleton />
      </main>
    );
  }
  if (!hasHomeContent(entries.data)) return <EmptyHome />;

  const { catchUp, undated } = grouped;
  const onlyUndated = grouped.timeline.length === 0 && catchUp.length === 0;
  const coming = [...list.soon, ...list.later].reduce((sum, day) => sum + day.rows.length, 0);
  const outNow = list.outNow.reduce((sum, day) => sum + day.rows.length, 0);

  return (
    <Marking surface="home">
      <main className="w-full py-5">
        <PageHead today={today} outToday={list.today?.rows.length ?? 0} />
        {onlyUndated ? (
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

export function HomePage() {
  return useSession() ? <Timeline /> : <EmptyHome />;
}
