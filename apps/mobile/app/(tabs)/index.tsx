import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  dayMonthLabel,
  groupTimeline,
  hasHomeContent,
  type HomeRow,
  type MediaType,
} from '@watchline/domain';
import { completeMovieFromCheck } from '@/features/watch/movieCheck';
import { rowCompletesSeason } from '@/features/watch/seasonConfetti';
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
import { track } from '@/lib/analytics';
import { useTabBarClearance } from '@/theme/layout';

/** How far the bottom-right floating cluster (list/by-month toggle stacked
 *  above the FAB) rises past the tab-bar clearance. Content pads this much extra
 *  so the last rows' checkboxes aren't hidden behind it. */
const BOTTOM_CONTROLS_CLEARANCE = 176;

export default function Timeline() {
  const { colors } = useTheme();
  const { spacing } = useDensity();
  const router = useRouter();
  const { data: entries, isLoading } = useWatchEntries();
  const { data: items } = useTimelineItems();
  // Copies the Series that have no copy yet, and keeps each copy and its Marks cached, so a
  // Mark moves the Next Episode before the server replies. Each card says whether Marking its
  // Next Episode completes a Season, for the row's check to throw the Season confetti.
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
  // Both views share one ScrollView, so switching kept the outgoing view's
  // offset — which lands you at the foot of the shorter one. Remember where
  // each view was and put it back.
  const offsets = useRef<Record<'list' | 'byMonth', number>>({ list: 0, byMonth: 0 });
  const currentOffset = useRef(0);
  /** The by-month view jumps to the current month the first time it opens; after
   *  that, the saved position is the better answer. */
  const byMonthSeen = useRef(false);

  const switchView = (next: 'list' | 'byMonth') => {
    if (next === timelineView) return;
    offsets.current[timelineView] = currentOffset.current;
    if (timelineView === 'byMonth') byMonthSeen.current = true;
    setTimelineView(next);
  };

  useEffect(() => {
    // Leave the by-month view's own jump to the current month alone on first open.
    if (timelineView === 'byMonth' && !byMonthSeen.current) return;
    // One frame late: the incoming content must lay out first, or the scroll is
    // clamped to the outgoing view's height.
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: offsets.current[timelineView], animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [timelineView]);

  const pause = (entryId: string) => {
    update.mutate({ entryId, patch: { paused: true } });
    setToast({
      message: 'Mis en pause',
      onUndo: () => update.mutate({ entryId, patch: { paused: false } }),
    });
  };

  /** The row's check: Mark its Next Episode, or set its Movie Completed. */
  const onMarkOf = (row: HomeRow) => {
    const { episode } = row;
    if (row.check === 'episode' && episode) {
      return () =>
        void mark({ mediaId: row.mediaId, entryId: row.entryId, episodes: [episode], mode: 'next' })
          .then((change) => rating.offer(change, row.title))
          .catch(alertMarkFailed);
    }
    if (row.check !== 'movie') return undefined;
    // The check fills on tap; this promise rejects on a refusal, so it un-fills.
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
            title="Rien à l'horizon"
            message="Ajoute des titres et retrouve ici leurs prochaines sorties, groupées par échéance."
            actionLabel="Ajouter un titre"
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
                    accessibilityLabel={v === 'list' ? 'Vue liste' : 'Vue calendrier'}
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
                  Rien dans ton calendrier pour l’instant.
                </Text>
              )
            ) : (
              <>
                {catchUp.length > 0 ? (
                  <Animated.View entering={FadeIn.duration(260)}>
                    <Pressable
                      onPress={() => setCatchUpOpen((v) => !v)}
                      style={styles.collapseHeader}
                      accessibilityRole="button"
                    >
                      <SectionHeader>{`À rattraper · ${catchUp.length}`}</SectionHeader>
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
                          item={item}
                          onOpen={() => openMedia(item.tmdbId, item.mediaType)}
                          onPause={() => pause(item.entryId)}
                          onMark={onMarkOf(item)}
                          completesSeason={rowCompletesSeason(cards, item)}
                        />
                      ))}
                    </Collapsible>
                  </Animated.View>
                ) : null}

                {grouped.map(([bucket, items]) => (
                  <Animated.View key={bucket} entering={FadeIn.duration(260)}>
                    <SectionHeader>{bucket}</SectionHeader>
                    {items.map((item) => {
                      const onMark = onMarkOf(item);
                      return (
                        <CardRow
                          key={item.key}
                          seed={item.seed}
                          title={item.title}
                          posterPath={item.posterPath}
                          backdropPath={item.backdropPath}
                          subtitle={item.subtitle}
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
                                  item.episode ? 'Marquer cet épisode vu' : 'Marquer comme vu'
                                }
                              />
                            ) : (
                              <Text style={[styles.timelineDate, { color: colors.textMeta }]}>
                                {dayMonthLabel(item.date)}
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
                      <SectionHeader>{`Pas encore daté · ${undated.length}`}</SectionHeader>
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
                          subtitle={item.subtitle}
                          onPress={() => openMedia(item.tmdbId, item.mediaType)}
                        />
                      ))}
                    </Collapsible>
                  </Animated.View>
                ) : null}

                {catchUp.length === 0 && grouped.length === 0 && undated.length === 0 ? (
                  <Text style={[styles.quiet, { color: colors.textMeta }]}>
                    Rien à rattraper ni à l’horizon pour l’instant.
                  </Text>
                ) : null}
              </>
            )}
          </Animated.ScrollView>
        </>
      )}
      <Fab onPress={() => router.push('/search')} accessibilityLabel="Rechercher un titre" />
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
