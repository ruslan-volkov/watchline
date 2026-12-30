import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { RatingSheet } from '@/components/RatingSheet';
import { SectionHeader } from '@/components/SectionHeader';
import { SlideSheet } from '@/components/SlideSheet';
import { StatusBadge } from '@/components/StatusBadge';
import { StatusChoices } from '@/components/StatusChoices';
import { Toast, type ToastState } from '@/components/Toast';
import { controlEdge } from '@/components/controlEdge';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';
import type { MediaSummary, WatchStatus } from '@watchline/domain';
import { episodesMarkedToast } from '@/features/watch/episodesMarked';
import { LastWatchedPicker, startsUnmarked } from '@/features/watch/LastWatchedPicker';
import { usePendingTracks } from '@/features/watch/usePendingTracks';
import { useRatingOffer } from '@/features/watch/useRatingOffer';
import { track } from '@/lib/analytics';
import { successHaptic, tapHaptic } from '@/lib/haptics';
import { alertTrackFailed } from '@/lib/alerts';
import { mediaCode, trackCode } from '@/lib/testIds';
import {
  type HeldRemove,
  useMediaSearch,
  useRemoveWithUndo,
  useTrending,
  useTrack,
  useWatchEntries,
} from '@watchline/client';

function useDebounced<T>(value: T, ms = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

type TrackSheet =
  | { step: 'status'; summary: MediaSummary }
  | { step: 'lastWatched'; summary: MediaSummary; tracked: boolean };

const resultKey = (item: MediaSummary) => `${item.mediaType}-${item.tmdbId}`;

export default function Search() {
  const { colors } = useTheme();
  const { spacing } = useDensity();
  const { t } = useTranslation();
  const router = useRouter();
  const removeWithUndo = useRemoveWithUndo('search');
  const rating = useRatingOffer('search');
  const { add } = useTrack('search');

  const { data: entries } = useWatchEntries();
  const trackedEntry = useMemo(() => {
    const map = new Map<string, { mediaId: string; status: WatchStatus }>();
    for (const e of entries ?? [])
      map.set(`${e.media.media_type}-${e.media.tmdb_id}`, {
        mediaId: e.media_id,
        status: e.status,
      });
    return map;
  }, [entries]);
  const pending = usePendingTracks(trackedEntry);

  const [query, setQuery] = useState('');
  const debounced = useDebounced(query);
  const search = useMediaSearch(debounced);
  const { data: results, isLoading } = search;
  const trending = useTrending();
  const showTrending = debounced.trim().length === 0;
  const shown = showTrending ? trending : search;

  const lastTracked = useRef<string | null>(null);
  useEffect(() => {
    const q = debounced.trim();
    if (!q || isLoading || !results || lastTracked.current === q) return;
    lastTracked.current = q;
    track('search_performed', { query_length: q.length, result_count: results.length });
  }, [debounced, isLoading, results]);

  const [sheet, setSheet] = useState<TrackSheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const [toast, setToast] = useState<ToastState | null>(null);
  const heldRemove = useRef<HeldRemove | null>(null);
  useEffect(() => () => heldRemove.current?.toastClosed(), []);

  const settleLastWatched = (summary: MediaSummary, ask: boolean) =>
    setSheet((shown) => {
      if (shown?.step !== 'lastWatched' || resultKey(shown.summary) !== resultKey(summary))
        return shown;
      return ask ? { ...shown, tracked: true } : null;
    });

  const startTrack = (summary: MediaSummary, status: WatchStatus, offerRating: boolean) =>
    void pending.run({
      key: resultKey(summary),
      send: () => add({ summary, status }),
      onSuccess: (change) => {
        successHaptic();
        if (offerRating) rating.offer(change, summary.title);
        settleLastWatched(summary, startsUnmarked(change));
      },
      onFailure: (e) => {
        settleLastWatched(summary, false);
        alertTrackFailed(summary.title, e);
      },
    });

  const chooseStatus = (summary: MediaSummary, status: WatchStatus) => {
    setSheet(
      summary.mediaType === 'tv' && status === 'watching'
        ? { step: 'lastWatched', summary, tracked: false }
        : null,
    );
    startTrack(summary, status, true);
  };

  const openMedia = (item: MediaSummary) => {
    Keyboard.dismiss();
    track('media_opened', {
      media_type: item.mediaType,
      tmdb_id: item.tmdbId,
      source: showTrending ? 'trending' : 'search',
    });
    router.push({
      pathname: '/media/[id]',
      params: { id: String(item.tmdbId), type: item.mediaType },
    });
  };

  const removeEntry = (mediaId: string) => {
    Keyboard.dismiss();
    tapHaptic();
    const held = removeWithUndo(mediaId);
    heldRemove.current = held;
    setToast({ message: t('search.removed'), onUndo: held.undo });
  };
  const closeToast = useCallback(() => {
    setToast(null);
    heldRemove.current?.toastClosed();
    heldRemove.current = null;
  }, []);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { paddingHorizontal: spacing.screenPadding }]}>
        <View
          style={[styles.searchBox, { backgroundColor: colors.surfaceAlt, ...controlEdge(colors) }]}
        >
          <Ionicons name="search" size={18} color={colors.textMeta} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            testID="search-input"
            placeholder={t('search.placeholder')}
            placeholderTextColor={colors.textMeta}
            style={[styles.input, { color: colors.textPrimary }]}
            returnKeyType="search"
          />
        </View>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          testID="search-cancel"
          accessibilityRole="button"
        >
          <Text style={[styles.cancel, { color: colors.accentInk }]}>{t('common.cancel')}</Text>
        </Pressable>
      </View>

      {/* Tapping anywhere outside the field closes the keyboard — with no list to
          scroll, these branches are the only thing left to tap. */}
      {shown.isLoading ? (
        <Pressable style={styles.center} onPress={Keyboard.dismiss} accessible={false}>
          <ActivityIndicator color={colors.accentInk} />
        </Pressable>
      ) : !shown.data ? (
        <Pressable style={styles.fill} onPress={Keyboard.dismiss} accessible={false}>
          <EmptyState
            testID="search-failed"
            icon="cloud-offline-outline"
            title={t('search.failedTitle')}
            message={t('search.failedBody')}
            actionLabel={t('common.retry')}
            onAction={() => void shown.refetch()}
          />
        </Pressable>
      ) : shown.data.length === 0 ? (
        <Pressable style={styles.fill} onPress={Keyboard.dismiss} accessible={false}>
          <EmptyState
            icon="film-outline"
            title={showTrending ? t('search.emptyTitle') : t('search.noResults')}
            message={showTrending ? t('search.emptyBody') : t('search.noResultsBody')}
          />
        </Pressable>
      ) : (
        <FlatList
          data={shown.data}
          keyExtractor={(item) => `${item.mediaType}-${item.tmdbId}`}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={
            showTrending ? (
              <SectionHeader testID="search-trending">{t('search.trending')}</SectionHeader>
            ) : undefined
          }
          contentContainerStyle={{ paddingHorizontal: spacing.screenPadding, paddingBottom: 40 }}
          renderItem={({ item }) => {
            const typeLabel = t(`mediaType.${item.mediaType}`);
            const year = item.releaseDate ? item.releaseDate.slice(0, 4) : null;
            const key = resultKey(item);
            const tracked = trackedEntry.get(key);
            const state = pending.stateOf(key);
            return (
              <ListRow
                seed={`${item.tmdbId}`}
                title={item.title}
                posterPath={item.posterPath}
                subtitle={year ? t('search.subtitle', { type: typeLabel, year }) : typeLabel}
                onPress={() => openMedia(item)}
                testID={`search-result-${mediaCode(item)}-${trackCode(state, tracked?.status)}`}
                right={
                  state === 'pending' ? (
                    // Swallows the tap so the row doesn't open: a pending Track is sent once.
                    <Pressable
                      onPress={() => {}}
                      hitSlop={8}
                      accessibilityLabel={t('search.adding')}
                      accessibilityState={{ busy: true }}
                    >
                      <ActivityIndicator color={colors.accentInk} style={styles.pending} />
                    </Pressable>
                  ) : state === 'tracked' && tracked ? (
                    <Pressable
                      onPress={() => removeEntry(tracked.mediaId)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={t('search.remove')}
                    >
                      <StatusBadge status={tracked.status} />
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => {
                        Keyboard.dismiss();
                        tapHaptic();
                        setSheet({ step: 'status', summary: item });
                      }}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={t('search.add')}
                    >
                      <Ionicons name="add-circle-outline" size={24} color={colors.accentInk} />
                    </Pressable>
                  )
                }
              />
            );
          }}
        />
      )}

      <SlideSheet onClose={closeSheet}>
        {sheet === null ? null : sheet.step === 'status' ? (
          <StatusChoices
            title={sheet.summary.title}
            onChoose={(status) => chooseStatus(sheet.summary, status)}
          />
        ) : (
          <LastWatchedPicker
            key={resultKey(sheet.summary)}
            tmdbId={sheet.summary.tmdbId}
            title={sheet.summary.title}
            tracked={sheet.tracked}
            onMarked={(marked) => {
              closeSheet();
              rating.offer(marked.change, sheet.summary.title);
              setToast(episodesMarkedToast(marked));
            }}
            onClose={closeSheet}
          />
        )}
      </SlideSheet>

      <RatingSheet {...rating.sheet} />
      <Toast toast={toast} onDismiss={closeToast} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  input: { flex: 1, fontSize: 16 },
  cancel: { fontSize: 16, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pending: { width: 24, height: 24 },
});
