import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AnimatedCheck } from '@/components/AnimatedCheck';
import { BacklogRow } from '@/components/BacklogRow';
import { CardRow } from '@/components/CardRow';
import { Collapsible } from '@/components/Collapsible';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { RatingSheet } from '@/components/RatingSheet';
import { Screen } from '@/components/Screen';
import { SkeletonList } from '@/components/SkeletonRow';
import { Toast, type ToastState } from '@/components/Toast';
import { SectionHeader } from '@/components/SectionHeader';
import { UpcomingCalendar } from '@/components/UpcomingCalendar';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';
import { entryErrorMessage } from '@/features/watch/entryError';
import {
  calendarItems as buildCalendarItems,
  catchUpRows,
  groupByBucket,
  type HomeRow,
  hasHomeContent,
  timelineRows,
  undatedRows,
} from '@/features/watch/homeRows';
import { useEntryMutations } from '@/features/watch/useEntryMutations';
import { useRatingOffer } from '@/features/watch/useRatingOffer';
import { useTrack } from '@/features/watch/useTrack';
import { useNowWatching } from '@/features/watch/useNowWatching';
import { useWatchEntries } from '@/features/watch/useWatchEntries';
import { watchKeys } from '@/features/watch/watchKeys';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { track } from '@/lib/analytics';
import { useTabBarClearance } from '@/theme/layout';
import { dayMonthLabel } from '@/utils/timeGrouping';
import type { MediaType } from '@/media/types';

/** How far the bottom-right floating cluster (Liste/Calendrier toggle stacked
 *  above the FAB) rises past the tab-bar clearance. Content pads this much extra
 *  so the last rows' checkboxes aren't hidden behind it. */
const BOTTOM_CONTROLS_CLEARANCE = 176;

export default function Timeline() {
  const { colors } = useTheme();
  const { spacing } = useDensity();
  const router = useRouter();
  const { data: entries, isLoading } = useWatchEntries();
  const rating = useRatingOffer('home');
  const { cards } = useNowWatching((change, entry) => rating.offer(change, entry.media.title));
  const { update } = useEntryMutations('home');
  const { setStatus } = useTrack('home');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [catchUpOpen, setCatchUpOpen] = useState(false);
  const [undatedOpen, setUndatedOpen] = useState(false);
  const [upcomingView, setUpcomingView] = useState<'list' | 'calendar'>('list');
  const scrollRef = useRef<Animated.ScrollView>(null);
  // Both views share one ScrollView, so switching kept the outgoing view's
  // offset — which lands you at the foot of the shorter one. Remember where
  // each view was and put it back.
  const offsets = useRef<Record<'list' | 'calendar', number>>({ list: 0, calendar: 0 });
  const currentOffset = useRef(0);
  /** The calendar jumps to the current month the first time it opens; after
   *  that, the saved position is the better answer. */
  const calendarSeen = useRef(false);

  const switchView = (next: 'list' | 'calendar') => {
    if (next === upcomingView) return;
    offsets.current[upcomingView] = currentOffset.current;
    if (upcomingView === 'calendar') calendarSeen.current = true;
    setUpcomingView(next);
  };

  useEffect(() => {
    // Leave the calendar's own jump to the current month alone on first open.
    if (upcomingView === 'calendar' && !calendarSeen.current) return;
    // One frame late: the incoming content must lay out first, or the scroll is
    // clamped to the outgoing view's height.
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: offsets.current[upcomingView], animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [upcomingView]);

  const pause = (entryId: string) => {
    update.mutate({ entryId, patch: { snoozed: true } });
    setToast({
      message: 'Mis en pause',
      onUndo: () => update.mutate({ entryId, patch: { snoozed: false } }),
    });
  };

  const completeMovie = async (mediaId: string, title: string) => {
    try {
      rating.offer(await setStatus({ mediaId, status: 'completed' }), title);
    } catch (e) {
      Alert.alert('Statut non enregistré', entryErrorMessage(e));
    }
  };
  /** The row's check: Mark its Next Episode, or set its Movie Completed. */
  const onMarkOf = (row: HomeRow) => {
    const { markNext } = row;
    if (row.episode) {
      return markNext
        ? () =>
            void markNext().catch((e: unknown) =>
              Alert.alert('Épisode non marqué', entryErrorMessage(e)),
            )
        : undefined;
    }
    const { movieMediaId } = row;
    return movieMediaId ? () => void completeMovie(movieMediaId, row.title) : undefined;
  };
  const { refreshing, onRefresh } = usePullRefresh([watchKeys.all]);
  const tabBarClearance = useTabBarClearance();

  const openMedia = (tmdbId: number, type: MediaType) => {
    track('media_opened', { media_type: type, tmdb_id: tmdbId, source: 'home' });
    router.push({ pathname: '/media/[id]', params: { id: String(tmdbId), type } });
  };

  const grouped = useMemo(
    () => groupByBucket(timelineRows(entries ?? [], cards)),
    [entries, cards],
  );
  const catchUp = useMemo(() => catchUpRows(entries ?? [], cards), [entries, cards]);
  const undated = useMemo(() => undatedRows(entries ?? [], cards), [entries, cards]);
  const calendarItems = useMemo(() => buildCalendarItems(entries ?? [], cards), [entries, cards]);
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
              {(['list', 'calendar'] as const).map((v) => {
                const active = upcomingView === v;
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
            {upcomingView === 'calendar' ? (
              calendarItems.length > 0 ? (
                <UpcomingCalendar
                  items={calendarItems}
                  onOpen={openMedia}
                  screenPadding={spacing.screenPadding}
                  scrollRef={scrollRef}
                  autoJump={!calendarSeen.current}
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
                        <BacklogRow
                          key={item.key}
                          item={item}
                          onOpen={() => openMedia(item.tmdbId, item.mediaType)}
                          onSnooze={() => pause(item.entryId)}
                          onMark={onMarkOf(item)}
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
                                resetKey={
                                  item.episode
                                    ? `${item.episode.seasonNumber}-${item.episode.episodeNumber}`
                                    : item.key
                                }
                                onMark={onMark}
                                accessibilityLabel={
                                  item.episode ? 'Marquer cet épisode vu' : 'Marquer comme vu'
                                }
                              />
                            ) : (
                              <Text style={[styles.upcomingDate, { color: colors.textMeta }]}>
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
  upcomingDate: { fontSize: 13, fontWeight: '600' },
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
