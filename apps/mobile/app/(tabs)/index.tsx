import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AnimatedCheck } from '@/components/AnimatedCheck';
import { CatchUpRow } from '@/components/CatchUpRow';
import { CardRow } from '@/components/CardRow';
import { Collapsible } from '@/components/Collapsible';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { RatingSheet } from '@/components/RatingSheet';
import { Screen } from '@/components/Screen';
import { SkeletonList } from '@/components/SkeletonRow';
import { Toast, type ToastState } from '@/components/Toast';
import { SectionHeader } from '@/components/SectionHeader';
import { TimelineByMonth } from '@/components/TimelineByMonth';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  groupTimeline,
  hasHomeContent,
  type HomeRow,
  type MediaType,
  rowCompletesSeason,
} from '@watchline/domain';
import { completeMovieFromCheck } from '@/features/watch/movieCheck';
import { useRatingOffer } from '@/features/watch/useRatingOffer';
import {
  watchKeys,
  useEntryMutations,
  useMarkEpisodes,
  useTrack,
  useTimelineItems,
  useToday,
  useWatchEntries,
  useNowWatching,
} from '@watchline/client';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { alertMarkFailed } from '@/lib/alerts';
import {
  catchUpSubtitleText,
  countdownText,
  dayMonthText,
  timelineGroupText,
  undatedSubtitleText,
} from '@/lib/i18n';
import { track } from '@/lib/analytics';
import { rowCode } from '@/lib/testIds';
import { useTabBarClearance } from '@/theme/layout';

const BOTTOM_CONTROLS_CLEARANCE = 176;

export default function Timeline() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { spacing } = useDensity();
  const router = useRouter();
  const { data: entries, isLoading } = useWatchEntries();
  const { data: items } = useTimelineItems();
  const { cards } = useNowWatching();
  const today = useToday();
  const rating = useRatingOffer('home');
  const { mark } = useMarkEpisodes();
  const { update } = useEntryMutations('home');
  const { setStatus } = useTrack('home');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [catchUpOpen, setCatchUpOpen] = useState(false);
  const [undatedOpen, setUndatedOpen] = useState(false);
  const [timelineView, setTimelineView] = useState<'list' | 'byMonth'>('list');
  const scrollRef = useRef<Animated.ScrollView>(null);
  const offsetByView = useRef<Record<'list' | 'byMonth', number>>({ list: 0, byMonth: 0 });
  const currentOffset = useRef(0);
  const byMonthSeen = useRef(false);

  const switchView = (next: 'list' | 'byMonth') => {
    if (next === timelineView) return;
    offsetByView.current[timelineView] = currentOffset.current;
    if (timelineView === 'byMonth') byMonthSeen.current = true;
    setTimelineView(next);
  };

  useEffect(() => {
    // Leave the by-month view's own jump to the current month alone on first open.
    if (timelineView === 'byMonth' && !byMonthSeen.current) return;
    // One frame late: the incoming content must lay out first, or the scroll is
    // clamped to the outgoing view's height.
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: offsetByView.current[timelineView], animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [timelineView]);

  const pause = (entryId: string) => {
    update.mutate({ entryId, patch: { paused: true } });
    setToast({
      message: t('home.paused'),
      onUndo: () => update.mutate({ entryId, patch: { paused: false } }),
    });
  };

  const onMarkOf = (row: HomeRow) => {
    const { episode } = row;
    if (row.check === 'episode' && episode) {
      return () =>
        void mark({ mediaId: row.mediaId, entryId: row.entryId, episodes: [episode], mode: 'next' })
          .then((change) => rating.offer(change, row.title))
          .catch(alertMarkFailed);
    }
    if (row.check !== 'movie') return undefined;
    return () =>
      completeMovieFromCheck(
        () => setStatus({ mediaId: row.mediaId, status: 'completed' }),
        (change) => rating.offer(change, row.title),
      );
  };
  const { refreshing, onRefresh } = usePullRefresh([watchKeys.all]);
  const tabBarClearance = useTabBarClearance();

  const openMedia = (tmdbId: number, type: MediaType) => {
    track('media_opened', { media_type: type, tmdb_id: tmdbId, source: 'home' });
    router.push({ pathname: '/media/[id]', params: { id: String(tmdbId), type } });
  };

  const {
    timeline: grouped,
    catchUp,
    undated,
    byMonth: byMonthItems,
  } = useMemo(() => groupTimeline(items ?? [], today), [items, today]);
  const hasContent = hasHomeContent(entries ?? []);

  return (
    <Screen padded={false}>
      {!hasContent ? (
        isLoading ? (
          <View style={{ paddingHorizontal: spacing.screenPadding }}>
            <SkeletonList />
          </View>
        ) : (
          <EmptyState
            icon="planet-outline"
            title={t('home.emptyTitle')}
            message={t('home.emptyBody')}
            actionLabel={t('lists.addTitle')}
            onAction={() => router.push('/search')}
          />
        )
      ) : (
        <>
          <View
            pointerEvents="box-none"
            style={[styles.toggleBar, { bottom: tabBarClearance + 68 }]}
          >
            <View style={styles.viewToggle}>
              {(['list', 'byMonth'] as const).map((v) => {
                const active = timelineView === v;
                return (
                  <Pressable
                    key={v}
                    onPress={() => switchView(v)}
                    style={[
                      styles.viewToggleItem,
                      { backgroundColor: active ? colors.accent : colors.surface },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={v === 'list' ? t('home.listView') : t('home.calendarView')}
                    accessibilityState={{ selected: active }}
                  >
                    <Ionicons
                      name={v === 'list' ? 'list' : 'calendar'}
                      size={22}
                      color={active ? colors.accentText : colors.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Animated.ScrollView
            ref={scrollRef}
            contentContainerStyle={{
              paddingHorizontal: spacing.screenPadding,
              paddingBottom: tabBarClearance + BOTTOM_CONTROLS_CLEARANCE,
            }}
            showsVerticalScrollIndicator={false}
            onScroll={(e) => {
              currentOffset.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={64}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.textSecondary}
              />
            }
          >
            {timelineView === 'byMonth' ? (
              byMonthItems.length > 0 ? (
                <TimelineByMonth
                  items={byMonthItems}
                  today={today}
                  onOpen={openMedia}
                  screenPadding={spacing.screenPadding}
                  scrollRef={scrollRef}
                  autoJump={!byMonthSeen.current}
                />
              ) : (
                <Text style={[styles.quiet, { color: colors.textMeta }]}>
                  {t('home.calendarEmpty')}
                </Text>
              )
            ) : (
              <>
                {catchUp.length > 0 ? (
                  <Animated.View entering={FadeIn.duration(260)}>
                    <Pressable
                      onPress={() => setCatchUpOpen((v) => !v)}
                      testID="home-catch-up-toggle"
                      style={styles.collapseHeader}
                      accessibilityRole="button"
                    >
                      <SectionHeader>
                        {t('lists.section', { title: t('home.catchUp'), total: catchUp.length })}
                      </SectionHeader>
                      <Ionicons
                        name={catchUpOpen ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={colors.textMeta}
                      />
                    </Pressable>
                    <Collapsible open={catchUpOpen}>
                      {catchUp.map((item) => (
                        <CatchUpRow
                          key={item.key}
                          item={{ ...item, subtitle: catchUpSubtitleText(item.subtitle) }}
                          testID={`home-catch-up-${rowCode(item)}`}
                          onOpen={() => openMedia(item.tmdbId, item.mediaType)}
                          onPause={() => pause(item.entryId)}
                          onMark={onMarkOf(item)}
                          completesSeason={rowCompletesSeason(cards, item)}
                        />
                      ))}
                    </Collapsible>
                  </Animated.View>
                ) : null}

                {grouped.map(({ key, group, rows }) => (
                  <Animated.View key={key} entering={FadeIn.duration(260)}>
                    <SectionHeader>{timelineGroupText(group)}</SectionHeader>
                    {rows.map((item) => {
                      const onMark = onMarkOf(item);
                      return (
                        <CardRow
                          key={item.key}
                          seed={item.seed}
                          title={item.title}
                          posterPath={item.posterPath}
                          backdropPath={item.backdropPath}
                          subtitle={countdownText(item.subtitle)}
                          onPress={() => openMedia(item.tmdbId, item.mediaType)}
                          right={
                            onMark ? (
                              <AnimatedCheck
                                key={
                                  item.episode
                                    ? `${item.episode.seasonNumber}-${item.episode.episodeNumber}`
                                    : item.key
                                }
                                onMark={onMark}
                                completesSeason={rowCompletesSeason(cards, item)}
                                accessibilityLabel={
                                  item.episode ? t('mark.episode') : t('mark.movie')
                                }
                              />
                            ) : (
                              <Text style={[styles.timelineDate, { color: colors.textMeta }]}>
                                {dayMonthText(item.date)}
                              </Text>
                            )
                          }
                        />
                      );
                    })}
                  </Animated.View>
                ))}

                {undated.length > 0 ? (
                  <Animated.View entering={FadeIn.duration(260)}>
                    <Pressable
                      onPress={() => setUndatedOpen((v) => !v)}
                      style={styles.collapseHeader}
                      accessibilityRole="button"
                    >
                      <SectionHeader>
                        {t('lists.section', { title: t('home.undated'), total: undated.length })}
                      </SectionHeader>
                      <Ionicons
                        name={undatedOpen ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={colors.textMeta}
                      />
                    </Pressable>
                    <Collapsible open={undatedOpen}>
                      {undated.map((item) => (
                        <CardRow
                          key={item.key}
                          seed={item.seed}
                          title={item.title}
                          posterPath={item.posterPath}
                          backdropPath={item.backdropPath}
                          subtitle={undatedSubtitleText(item.subtitle)}
                          onPress={() => openMedia(item.tmdbId, item.mediaType)}
                        />
                      ))}
                    </Collapsible>
                  </Animated.View>
                ) : null}

                {catchUp.length === 0 && grouped.length === 0 && undated.length === 0 ? (
                  <Text style={[styles.quiet, { color: colors.textMeta }]}>
                    {t('home.nothing')}
                  </Text>
                ) : null}
              </>
            )}
          </Animated.ScrollView>
        </>
      )}
      <Fab
        onPress={() => router.push('/search')}
        testID="home-search"
        accessibilityLabel={t('lists.searchTitle')}
      />
      <RatingSheet {...rating.sheet} />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  quiet: { fontSize: 15, marginTop: 24, textAlign: 'center' },
  timelineDate: { fontSize: 13, fontWeight: '600' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  collapseHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleBar: {
    position: 'absolute',
    right: 20,
    width: 56,
    alignItems: 'center',
    zIndex: 10,
  },
  viewToggle: { flexDirection: 'column', alignItems: 'center', gap: 8 },
  viewToggleItem: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
});
