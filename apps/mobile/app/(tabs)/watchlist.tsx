import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AnimatedCheck } from '@/components/AnimatedCheck';
import { CardRow } from '@/components/CardRow';
import { Collapsible } from '@/components/Collapsible';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { RatingSheet } from '@/components/RatingSheet';
import { Screen } from '@/components/Screen';
import { SkeletonList } from '@/components/SkeletonRow';
import { SectionHeader } from '@/components/SectionHeader';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useRatingOffer } from '@/features/watch/useRatingOffer';
import {
  type MediaType,
  type NowWatchingCardData,
  seriesProgressLine,
  watchlistSubtitle,
} from '@watchline/domain';
import { watchKeys, useNowWatching, useToday, useWatchEntries } from '@watchline/client';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { alertMarkFailed } from '@/lib/alerts';
import { track } from '@/lib/analytics';
import { nowWatchingSubtitleText, watchlistSubtitleText } from '@/lib/i18n';
import { progressCode, storedMediaCode } from '@/lib/testIds';
import { useTabBarClearance } from '@/theme/layout';

type Filter = 'all' | 'movie' | 'tv';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tout' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Séries' },
];

function Section({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <Pressable onPress={onToggle} style={styles.sectionHeader} accessibilityRole="button">
        <SectionHeader>{`${title} · ${count}`}</SectionHeader>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMeta} />
      </Pressable>
      <Collapsible open={open}>{children}</Collapsible>
    </View>
  );
}

function WatchingRow({ card, onPress }: { card: NowWatchingCardData; onPress: () => void }) {
  const ep = card.nextEpisode;
  const { markNext } = card;
  const code = `${storedMediaCode(card.entry.media)}-${progressCode(seriesProgressLine(card))}`;
  return (
    <CardRow
      testID={`watchlist-watching-${code}`}
      seed={`${card.entry.media.tmdb_id}`}
      title={card.entry.media.title}
      posterPath={card.entry.media.poster_path}
      backdropPath={card.entry.media.backdrop_path}
      subtitle={nowWatchingSubtitleText(card.subtitle)}
      progress={card.progress}
      onPress={onPress}
      right={
        markNext && ep ? (
          <AnimatedCheck
            key={`${ep.seasonNumber}-${ep.episodeNumber}`}
            onMark={() => void markNext().catch(alertMarkFailed)}
            completesSeason={card.nextEpisodeCompletesSeason}
            accessibilityLabel={`Marquer S${ep.seasonNumber}E${ep.episodeNumber} vu`}
          />
        ) : undefined
      }
    />
  );
}

export default function Watchlist() {
  const { colors } = useTheme();
  const { spacing } = useDensity();
  const router = useRouter();
  const { data: entries, isLoading } = useWatchEntries();
  const today = useToday();
  const rating = useRatingOffer('watchlist');
  const { cards } = useNowWatching((change, entry) => rating.offer(change, entry.media.title));
  const [filter, setFilter] = useState<Filter>('all');
  const [enCoursOpen, setEnCoursOpen] = useState(true);
  const [aVoirOpen, setAVoirOpen] = useState(true);
  const { refreshing, onRefresh } = usePullRefresh([watchKeys.all]);
  const tabBarClearance = useTabBarClearance();

  const planToWatch = useMemo(
    () =>
      (entries ?? [])
        .filter((e) => e.status === 'plan_to_watch' && !e.paused)
        .filter((e) => filter === 'all' || e.media.media_type === filter),
    [entries, filter],
  );
  const watching = useMemo(() => (filter === 'movie' ? [] : cards), [cards, filter]);

  const openMedia = (tmdbId: number, type: MediaType) => {
    track('media_opened', { media_type: type, tmdb_id: tmdbId, source: 'watchlist' });
    router.push({ pathname: '/media/[id]', params: { id: String(tmdbId), type } });
  };

  return (
    <Screen padded={false}>
      <View style={[styles.filters, { paddingHorizontal: spacing.screenPadding }]}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceAlt }]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.accentText : colors.textSecondary },
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {planToWatch.length === 0 && watching.length === 0 ? (
        isLoading ? (
          <View style={{ paddingHorizontal: spacing.screenPadding }}>
            <SkeletonList />
          </View>
        ) : (
          <EmptyState
            icon="bookmark-outline"
            title="Ta watchlist est vide"
            message="Garde ici les films et séries que tu veux voir — tu les retrouveras au bon moment."
            actionLabel="Ajouter un titre"
            onAction={() => router.push('/search')}
          />
        )
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.screenPadding,
            paddingBottom: tabBarClearance + 72,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.textSecondary}
            />
          }
        >
          {watching.length > 0 ? (
            <Section
              title="En cours"
              count={watching.length}
              open={enCoursOpen}
              onToggle={() => setEnCoursOpen((v) => !v)}
            >
              {watching.map((c) => (
                <WatchingRow
                  key={c.entry.id}
                  card={c}
                  onPress={() => openMedia(c.entry.media.tmdb_id, 'tv')}
                />
              ))}
            </Section>
          ) : null}

          {planToWatch.length > 0 ? (
            <Section
              title="À voir"
              count={planToWatch.length}
              open={aVoirOpen}
              onToggle={() => setAVoirOpen((v) => !v)}
            >
              {planToWatch.map((item) => (
                <CardRow
                  key={item.id}
                  testID={`watchlist-planned-${storedMediaCode(item.media)}`}
                  seed={`${item.media.tmdb_id}`}
                  title={item.media.title}
                  posterPath={item.media.poster_path}
                  backdropPath={item.media.backdrop_path}
                  subtitle={watchlistSubtitleText(watchlistSubtitle(item.media, today))}
                  onPress={() => openMedia(item.media.tmdb_id, item.media.media_type)}
                />
              ))}
            </Section>
          ) : null}
        </ScrollView>
      )}
      <Fab
        onPress={() => router.push('/search')}
        testID="watchlist-search"
        accessibilityLabel="Rechercher un titre"
      />
      <RatingSheet {...rating.sheet} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  filters: { flexDirection: 'row', gap: 8, paddingBottom: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999 },
  chipText: { fontSize: 14, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
