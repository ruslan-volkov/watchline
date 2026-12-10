import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { StatusBadge } from '@/components/StatusBadge';
import { StatusSheet } from '@/components/StatusSheet';
import { Toast, type ToastState } from '@/components/Toast';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';
import type { MediaSummary, WatchStatus } from '@watchline/domain';
import { usePendingTracks } from '@/features/watch/usePendingTracks';
import { useRatingOffer } from '@/features/watch/useRatingOffer';
import { track } from '@/lib/analytics';
import { successHaptic, tapHaptic } from '@/lib/haptics';
import { alertTrackFailed } from '@/lib/alerts';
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

const resultKey = (item: MediaSummary) => `${item.mediaType}-${item.tmdbId}`;

export default function Search() {
  const { colors } = useTheme();
  const { spacing } = useDensity();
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
  const { data: results, isLoading } = useMediaSearch(debounced);
  const { data: trending, isLoading: trendingLoading } = useTrending();
  const showTrending = debounced.trim().length === 0;

  // One event per distinct query, once its results have landed. The text
  // itself is never sent — only how long it was and how many titles came back,
  // which is what tells us whether search is finding things.
  const lastTracked = useRef<string | null>(null);
  useEffect(() => {
    const q = debounced.trim();
    if (!q || isLoading || !results || lastTracked.current === q) return;
    lastTracked.current = q;
    track('search_performed', { query_length: q.length, result_count: results.length });
  }, [debounced, isLoading, results]);

  const [selected, setSelected] = useState<MediaSummary | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  // The Remove the toast offers to Undo, sent when the screen goes with its toast (ADR 0014).
  const heldRemove = useRef<HeldRemove | null>(null);
  useEffect(() => () => heldRemove.current?.toastClosed(), []);

  const startTrack = (summary: MediaSummary, status: WatchStatus, offerRating: boolean) =>
    void pending.run({
      key: resultKey(summary),
      send: () => add({ summary, status }),
      onSuccess: (change) => {
        successHaptic();
        if (offerRating) rating.offer(change, summary.title);
      },
      onFailure: (e) => alertTrackFailed(summary.title, e),
    });

  const chooseStatus = (summary: MediaSummary, status: WatchStatus) => {
    setSelected(null);
    startTrack(summary, status, true);
  };

  // Tapping a result row opens its detail sheet; adding is reserved for the "+".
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

  // Re-tapping the status tag Removes the entry, with an "Annuler" toast (ADR 0014).
  const removeEntry = (mediaId: string) => {
    tapHaptic();
    const held = removeWithUndo(mediaId);
    heldRemove.current = held;
    setToast({ message: 'Retiré de ton suivi', onUndo: held.undo });
  };
  const closeToast = useCallback(() => {
    setToast(null);
    heldRemove.current?.toastClosed();
    heldRemove.current = null;
  }, []);

  const listData = useMemo(
    () => (showTrending ? (trending ?? []) : (results ?? [])),
    [showTrending, trending, results],
  );
  const loading = showTrending ? trendingLoading : isLoading;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { paddingHorizontal: spacing.screenPadding }]}>
        <View style={[styles.searchBox, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="search" size={18} color={colors.textMeta} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher un film ou une série"
            placeholderTextColor={colors.textMeta}
            style={[styles.input, { color: colors.textPrimary }]}
            returnKeyType="search"
          />
        </View>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.cancel, { color: colors.accentInk }]}>Annuler</Text>
        </Pressable>
      </View>

      {/* Tapping anywhere outside the field closes the keyboard — with no list to
          scroll, these branches are the only thing left to tap. */}
      {loading ? (
        <Pressable style={styles.center} onPress={Keyboard.dismiss} accessible={false}>
          <ActivityIndicator color={colors.accentInk} />
        </Pressable>
      ) : listData.length === 0 ? (
        <Pressable style={styles.fill} onPress={Keyboard.dismiss} accessible={false}>
          <EmptyState
            icon="film-outline"
            title={showTrending ? 'Cherche un titre' : 'Aucun résultat'}
            message={
              showTrending
                ? 'Tape le nom d’un film ou d’une série pour l’ajouter à ton suivi.'
                : 'Essaie un autre nom — orthographe ou titre original.'
            }
          />
        </Pressable>
      ) : (
        <FlatList
          data={listData}
          keyExtractor={(item) => `${item.mediaType}-${item.tmdbId}`}
          // Taps on rows still go through; scrolling the results puts the
          // keyboard away, as everywhere else on iOS.
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={
            showTrending ? <SectionHeader>Tendances cette semaine</SectionHeader> : undefined
          }
          contentContainerStyle={{ paddingHorizontal: spacing.screenPadding, paddingBottom: 40 }}
          renderItem={({ item }) => {
            const typeLabel = item.mediaType === 'tv' ? 'Série' : 'Film';
            const year = item.releaseDate ? item.releaseDate.slice(0, 4) : null;
            const key = resultKey(item);
            const tracked = trackedEntry.get(key);
            const state = pending.stateOf(key);
            return (
              <ListRow
                seed={`${item.tmdbId}`}
                title={item.title}
                posterPath={item.posterPath}
                subtitle={year ? `${typeLabel} · ${year}` : typeLabel}
                onPress={() => openMedia(item)}
                right={
                  state === 'pending' ? (
                    // Swallows the tap so the row doesn't open: a pending Track is sent once.
                    <Pressable
                      onPress={() => {}}
                      hitSlop={8}
                      accessibilityLabel="Ajout en cours"
                      accessibilityState={{ busy: true }}
                    >
                      <ActivityIndicator color={colors.accentInk} style={styles.pending} />
                    </Pressable>
                  ) : state === 'tracked' && tracked ? (
                    <Pressable
                      onPress={() => removeEntry(tracked.mediaId)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Retirer de mon suivi"
                    >
                      <StatusBadge status={tracked.status} />
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => {
                        // The status sheet slides up from the bottom — the
                        // keyboard would otherwise cover it.
                        Keyboard.dismiss();
                        tapHaptic();
                        setSelected(item);
                      }}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Ajouter"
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

      <StatusSheet
        title={selected?.title ?? null}
        onChoose={(status) => selected && chooseStatus(selected, status)}
        onClose={() => setSelected(null)}
      />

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
