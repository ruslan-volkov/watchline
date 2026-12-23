import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { PosterPlaceholder } from '@/components/PosterPlaceholder';
import { RatingStars } from '@/components/RatingStars';
import { Screen } from '@/components/Screen';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';
import { watchKeys, useProgressForEntries, useWatchEntries } from '@watchline/client';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { averageRatingText } from '@/features/watch/ratingCopy';
import { track } from '@/lib/analytics';
import { storedMediaCode } from '@/lib/testIds';
import { useTabBarClearance } from '@/theme/layout';
import type { EntryWithMedia, MediaType, WatchStatus } from '@watchline/domain';

type Sort = 'recent' | 'rating' | 'az';
const SORTS = [
  { key: 'recent', labelKey: 'library.recent' },
  { key: 'rating', labelKey: 'library.bestRated' },
  { key: 'az', labelKey: 'library.az' },
] as const satisfies readonly { key: Sort; labelKey: string }[];

type Shelf = Extract<WatchStatus, 'completed' | 'dropped'>;
const SHELVES = [
  { key: 'completed', labelKey: 'library.completed' },
  { key: 'dropped', labelKey: 'library.dropped' },
] as const satisfies readonly { key: Shelf; labelKey: string }[];

function Counter({ value, label }: { value: number | string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.counter}>
      <Text style={[styles.counterValue, { color: colors.textPrimary }]}>{value}</Text>
      <Text style={[styles.counterLabel, { color: colors.textMeta }]}>{label}</Text>
    </View>
  );
}

export default function Library() {
  const { colors } = useTheme();
  const { spacing } = useDensity();
  const { t } = useTranslation();
  const router = useRouter();
  const { data: entries, isLoading } = useWatchEntries();
  const [sort, setSort] = useState<Sort>('recent');
  const [shelf, setShelf] = useState<Shelf>('completed');
  const { refreshing, onRefresh } = usePullRefresh([watchKeys.all]);
  const tabBarClearance = useTabBarClearance();

  const allIds = useMemo(() => (entries ?? []).map((e) => e.id), [entries]);
  const { data: progressRows } = useProgressForEntries(allIds);

  const stats = useMemo(() => {
    const list = entries ?? [];
    const rated = list.filter((e) => e.status === 'completed' && e.rating != null);
    const avg = rated.length ? rated.reduce((s, e) => s + (e.rating ?? 0), 0) / rated.length : null;
    return {
      movies: list.filter((e) => e.media.media_type === 'movie' && e.status === 'completed').length,
      series: list.filter((e) => e.media.media_type === 'tv' && e.status === 'completed').length,
      episodes: progressRows?.length ?? 0,
      watching: list.filter((e) => e.status === 'watching').length,
      planToWatch: list.filter((e) => e.status === 'plan_to_watch').length,
      dropped: list.filter((e) => e.status === 'dropped').length,
      avg,
    };
  }, [entries, progressRows]);

  const shelved = useMemo(() => {
    const list = (entries ?? []).filter((e) => e.status === shelf);
    const sorted = [...list];
    if (sort === 'az') {
      sorted.sort((a, b) => a.media.title.localeCompare(b.media.title));
    } else if (sort === 'rating') {
      sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    } else {
      sorted.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    }
    return sorted;
  }, [entries, sort, shelf]);

  const openMedia = (tmdbId: number, type: MediaType) => {
    track('media_opened', { media_type: type, tmdb_id: tmdbId, source: 'library' });
    router.push({ pathname: '/media/[id]', params: { id: String(tmdbId), type } });
  };

  const cols = 3;
  const gap = 12;
  const posterW =
    (Dimensions.get('window').width - spacing.screenPadding * 2 - gap * (cols - 1)) / cols;

  const renderItem = ({ item }: { item: EntryWithMedia }) => (
    <Pressable
      style={{ width: posterW }}
      onPress={() => openMedia(item.media.tmdb_id, item.media.media_type)}
      testID={`library-poster-${storedMediaCode(item.media)}`}
      accessibilityRole="button"
    >
      <PosterPlaceholder
        seed={`${item.media.tmdb_id}`}
        title={item.media.title}
        posterPath={item.media.poster_path}
        width={posterW}
      />
      <Text numberOfLines={1} style={[styles.posterTitle, { color: colors.textPrimary }]}>
        {item.media.title}
      </Text>
      {item.rating ? (
        <RatingStars value={item.rating} size={12} />
      ) : (
        <Text style={[styles.unrated, { color: colors.textMeta }]}>{t('library.unrated')}</Text>
      )}
    </Pressable>
  );

  const header = (
    <View>
      <View
        style={[styles.counters, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Counter value={stats.movies} label={t('library.counters.movies')} />
        <Counter value={stats.series} label={t('library.counters.series')} />
        <Counter value={stats.episodes} label={t('library.counters.episodes')} />
        <Counter value={averageRatingText(stats.avg)} label={t('library.counters.average')} />
        <Counter value={stats.watching} label={t('library.counters.watching')} />
        <Counter value={stats.planToWatch} label={t('library.counters.planToWatch')} />
        <Counter value={stats.dropped} label={t('library.counters.dropped')} />
      </View>
      <View style={[styles.shelves, { backgroundColor: colors.surfaceAlt }]}>
        {SHELVES.map((s) => {
          const active = shelf === s.key;
          return (
            <Pressable
              key={s.key}
              onPress={() => setShelf(s.key)}
              testID={`library-shelf-${s.key}`}
              style={[styles.shelf, active && { backgroundColor: colors.surface }]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.textPrimary : colors.textSecondary },
                ]}
              >
                {t(s.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.sorts}>
        {SORTS.map((s) => {
          const active = sort === s.key;
          return (
            <Pressable
              key={s.key}
              onPress={() => setSort(s.key)}
              style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceAlt }]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.accentText : colors.textSecondary },
                ]}
              >
                {t(s.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <Screen padded={false}>
      {shelved.length === 0 ? (
        isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.accentInk} />
          </View>
        ) : (
          <>
            <View style={{ paddingHorizontal: spacing.screenPadding }}>{header}</View>
            {shelf === 'completed' ? (
              <EmptyState
                icon="grid-outline"
                title={t('library.emptyCompletedTitle')}
                message={t('library.emptyCompletedBody')}
              />
            ) : (
              <EmptyState
                icon="archive-outline"
                title={t('library.emptyDroppedTitle')}
                message={t('library.emptyDroppedBody')}
              />
            )}
          </>
        )
      ) : (
        <FlatList
          data={shelved}
          keyExtractor={(item) => item.id}
          numColumns={cols}
          ListHeaderComponent={header}
          columnWrapperStyle={{ gap }}
          contentContainerStyle={{
            paddingHorizontal: spacing.screenPadding,
            paddingBottom: tabBarClearance,
            gap: 16,
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.textSecondary}
            />
          }
          renderItem={renderItem}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  counters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    paddingVertical: 8,
    marginBottom: 16,
  },
  counter: { width: '25%', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4 },
  counterValue: { fontSize: 22, fontWeight: '800' },
  counterLabel: { fontSize: 12, marginTop: 2, textAlign: 'center' },
  shelves: { flexDirection: 'row', borderRadius: 12, padding: 4, marginBottom: 12 },
  shelf: { flex: 1, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sorts: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '600' },
  posterTitle: { fontSize: 13, fontWeight: '600', marginTop: 6, marginBottom: 2 },
  unrated: { fontSize: 11 },
});
