import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { PosterPlaceholder } from '@/components/PosterPlaceholder';
import { ProgressBar } from '@/components/ProgressBar';
import { RatingSheet } from '@/components/RatingSheet';
import { RatingStars } from '@/components/RatingStars';
import { Toast, type ToastState } from '@/components/Toast';
import { useTheme } from '@/contexts/ThemeContext';
import { DownloadIcon, DownloadRow } from '@/features/nas/DownloadControls';
import { useDownloads, type DownloadScope } from '@/features/nas/useDownloads';
import { RecommendSheet } from '@/features/recommendations/RecommendSheet';
import { useEntryMutations } from '@/features/watch/useEntryMutations';
import type { EntryChange } from '@/features/watch/api';
import { entryErrorMessage } from '@/features/watch/entryError';
import { justCompleted } from '@/features/watch/justCompleted';
import type { MarkRef } from '@/features/watch/seriesProgress';
import { useMedia } from '@/features/watch/useMedia';
import { mediaProvider } from '@/media/provider';
import { successHaptic, tapHaptic } from '@/lib/haptics';
import { posterAccentColor } from '@/theme/posterColors';
import { mediaKeys } from '@/features/media/mediaKeys';
import { releaseLine } from '@/features/media/releaseLine';
import { statusLabels } from '@/theme/tokens';
import { airDateLabel } from '@/utils/timeGrouping';
import type { MediaType, WatchStatus } from '@/media/types';

const STATUSES: WatchStatus[] = ['plan_to_watch', 'watching', 'completed', 'dropped'];

export default function MediaDetail() {
  const { colors, scheme } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; type: string }>();
  const tmdbId = Number(params.id);
  const mediaType = (params.type as MediaType) ?? 'movie';

  const { update, remove } = useEntryMutations('media_detail');
  const media = useMedia({ mediaType, tmdbId });
  const entry = media.entry ?? undefined;
  // Seasons and Episodes come from Watchline's copy of the Catalogue. Specials are stored
  // but not shown yet.
  const seasons = useMemo(
    () => (media.copy?.seasons ?? []).filter((s) => !s.isSpecial),
    [media.copy],
  );
  const series = media.progress;

  const { data: details, isLoading } = useQuery({
    queryKey: mediaKeys.detail(mediaType, tmdbId),
    queryFn: () => mediaProvider.getDetails(tmdbId, mediaType),
  });

  const downloads = useDownloads(tmdbId, mediaType);

  const [ratingOpen, setRatingOpen] = useState(false);
  const [recommendOpen, setRecommendOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [overviewExpanded, setOverviewExpanded] = useState(false);

  // Season collapse: by default only the Season holding the Next Episode is open;
  // nothing watched yet keeps every Season closed. Per-season taps override it.
  const [seasonOverrides, setSeasonOverrides] = useState<Record<number, boolean>>({});
  const defaultOpenSeason = series?.defaultSeason ?? null;
  const isSeasonOpen = (n: number) => seasonOverrides[n] ?? n === defaultOpenSeason;
  const toggleSeasonOpen = (n: number) =>
    setSeasonOverrides((o) => ({ ...o, [n]: !(o[n] ?? n === defaultOpenSeason) }));

  const seed = `${tmdbId}`;

  // The entry the Rating sheet rates: the one that has just become Completed, which may not
  // be in the entries list yet when the action created it.
  const [ratedEntryId, setRatedEntryId] = useState<string | null>(null);
  const offerRating = (change: EntryChange) => {
    if (!justCompleted(change)) return;
    setRatedEntryId(change.entry.id);
    setRatingOpen(true);
  };

  const changeStatus = async (status: WatchStatus) => {
    try {
      offerRating(await media.setStatus(status));
    } catch (e) {
      Alert.alert('Statut non enregistré', entryErrorMessage(e));
    }
  };

  const submitRating = async (rating: number | null, notes: string | null) => {
    const id = entry?.id ?? ratedEntryId;
    if (id) await update.mutateAsync({ entryId: id, patch: { rating, notes } });
    setRatingOpen(false);
  };

  // A refused Mark or Unmark has already been rolled back on screen; say why.
  const saveMarks = async (save: Promise<EntryChange>) => {
    try {
      offerRating(await save);
    } catch (e) {
      Alert.alert('Épisodes non enregistrés', entryErrorMessage(e));
    }
  };

  // Marking an Episode of an untracked title tracks it as Watching in the same request.
  const toggleEpisode = async (ref: MarkRef) => {
    if (media.isMarked(ref)) {
      await saveMarks(media.unmark([ref]));
      return;
    }
    const earlier = series?.earlierUnwatched(ref) ?? [];
    const plan = { toMark: [...earlier, ref], extra: earlier.length };
    const markOne = async () => {
      tapHaptic();
      await saveMarks(media.mark([ref]));
    };
    // No earlier unwatched episodes → just mark this one, no prompt.
    if (plan.extra === 0) {
      await markOne();
      return;
    }
    // Earlier episodes are unwatched (skipping ahead, or an anthology like True
    // Detective where seasons are independent): let the user choose rather than
    // forcing the cascade.
    const markAll = async () => {
      tapHaptic();
      let change: EntryChange;
      try {
        change = await media.mark(plan.toMark, 'cascade');
      } catch (e) {
        Alert.alert('Épisodes non enregistrés', entryErrorMessage(e));
        return;
      }
      offerRating(change);
      setToast({
        message: `${plan.toMark.length} épisodes marqués vus`,
        onUndo: () => void undoCascade(plan.toMark, change),
      });
    };
    Alert.alert(
      'Épisodes précédents non vus',
      `${plan.extra} épisode${plan.extra > 1 ? 's' : ''} avant S${ref.seasonNumber}E${ref.episodeNumber} ${
        plan.extra > 1 ? 'ne sont pas vus' : 'n’est pas vu'
      }. Que veux-tu marquer ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Seulement celui-ci', onPress: () => void markOne() },
        { text: 'Celui-ci + les précédents', onPress: () => void markAll() },
      ],
    );
  };

  // Undo puts back the Status from before the Cascade too: Unmarking alone leaves a Series
  // Watching, and a title the Cascade started tracking is removed again. A Series that was
  // Completed stays as the Unmark leaves it: setting Completed again would re-Mark the
  // Episodes just taken back.
  const undoCascade = async (refs: MarkRef[], cascade: EntryChange) => {
    const before = cascade.previousStatus;
    try {
      if (before === null) {
        await remove.mutateAsync(cascade.entry.media_id);
        return;
      }
      const after = await media.unmark(refs);
      if (before !== 'completed' && before !== after.entry.status) await media.setStatus(before);
    } catch (e) {
      Alert.alert('Épisodes non enregistrés', entryErrorMessage(e));
    }
  };

  const toggleSeason = async (episodes: MarkRef[]) => {
    const refs = episodes.map((e) => ({
      seasonNumber: e.seasonNumber,
      episodeNumber: e.episodeNumber,
    }));
    if (refs.every((r) => media.isMarked(r))) {
      await saveMarks(media.unmark(refs));
    } else {
      // Deliberate bulk action — mark every unwatched episode of the season, no dialog.
      successHaptic();
      await saveMarks(media.mark(refs.filter((r) => !media.isMarked(r))));
    }
  };

  // Tap asks the NAS for the title with its default quality profile; a long
  // press lets the user pick another one first.
  const startDownload = async (scope: DownloadScope, chooseProfile = false) => {
    if (downloads.pending) return;
    let profileId: number | undefined;
    if (chooseProfile) {
      const picked = await downloads.chooseProfile();
      if (picked === null) return;
      profileId = picked;
    }
    tapHaptic();
    const outcome = await downloads.request(scope, profileId);
    if (outcome.ok) setToast({ message: outcome.message });
    else Alert.alert('Téléchargement impossible', outcome.message);
  };

  const confirmRemove = () => {
    if (!entry) return;
    Alert.alert('Retirer ce titre ?', 'Il sera retiré de ton suivi et de ta watchlist.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => {
          await remove.mutateAsync(entry.media_id);
          router.back();
        },
      },
    ]);
  };

  if (isLoading || (mediaType === 'tv' && media.isLoading)) {
    return (
      <SafeAreaView style={[styles.root, styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accentInk} />
      </SafeAreaView>
    );
  }

  // Details couldn't be loaded (e.g. a stale/mock id not on TMDB). Don't hang —
  // let the user go back or remove the broken entry from their list.
  if (!details) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
            <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
          </Pressable>
        </View>
        <View style={[styles.center, { flex: 1, paddingHorizontal: 32 }]}>
          <Ionicons name="cloud-offline-outline" size={40} color={colors.textMeta} />
          <Text style={[styles.notFoundTitle, { color: colors.textPrimary }]}>
            Titre introuvable
          </Text>
          <Text style={[styles.notFoundText, { color: colors.textSecondary }]}>
            Ce titre n’est pas disponible sur TMDB. S’il vient d’un ancien test, tu peux le retirer
            de ton suivi.
          </Text>
          {entry ? (
            <Button
              label="Retirer de mon suivi"
              variant="secondary"
              onPress={confirmRemove}
              style={{ marginTop: 8 }}
            />
          ) : null}
        </View>
      </SafeAreaView>
    );
  }

  const accent = posterAccentColor(seed, scheme);

  const formatRuntime = (m: number) => {
    const h = Math.floor(m / 60);
    const min = m % 60;
    return h > 0 ? `${h}h${min ? ` ${min}` : ''}` : `${min} min`;
  };
  const metaParts: string[] = [mediaType === 'tv' ? 'Série' : 'Film'];
  if (details.releaseDate) metaParts.push(details.releaseDate.slice(0, 4));
  if (mediaType === 'movie' && details.runtimeMinutes) {
    metaParts.push(formatRuntime(details.runtimeMinutes));
  }
  if (mediaType === 'tv' && seasons.length > 0) {
    metaParts.push(`${seasons.length} saison${seasons.length > 1 ? 's' : ''}`);
  }
  const genres = (details.genres ?? []).slice(0, 3);
  // Where the title stands: a movie's release date, a series' return date, or
  // whether it is over for good.
  const release = releaseLine(details);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <View style={styles.topActions}>
          <Pressable
            onPress={() => setRecommendOpen(true)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Recommander à un ami"
          >
            <Ionicons name="paper-plane-outline" size={22} color={colors.textSecondary} />
          </Pressable>
          {entry ? (
            <>
              <Pressable
                onPress={() =>
                  update.mutate({ entryId: entry.id, patch: { snoozed: !entry.snoozed } })
                }
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={entry.snoozed ? 'Reprendre' : 'Mettre en pause'}
              >
                <Ionicons
                  name={entry.snoozed ? 'play-circle-outline' : 'pause-circle-outline'}
                  size={24}
                  color={entry.snoozed ? colors.accentInk : colors.textSecondary}
                />
              </Pressable>
              <Pressable onPress={confirmRemove} hitSlop={10} accessibilityRole="button">
                <Ionicons name="trash-outline" size={22} color={colors.textSecondary} />
              </Pressable>
            </>
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <PosterPlaceholder
            seed={seed}
            title={details.title}
            posterPath={details.posterPath}
            width={110}
          />
          <View style={styles.heroText}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{details.title}</Text>
            <Text style={[styles.meta, { color: colors.textMeta, marginBottom: release ? 3 : 8 }]}>
              {metaParts.join(' · ')}
            </Text>
            {release ? (
              <Text
                style={[
                  styles.release,
                  { color: release.upcoming ? colors.accentInk : colors.textSecondary },
                ]}
              >
                {release.text}
              </Text>
            ) : null}
            {genres.length > 0 ? (
              <View style={styles.genres}>
                {genres.map((g) => (
                  <View key={g} style={[styles.genreChip, { backgroundColor: colors.surfaceAlt }]}>
                    <Text style={[styles.genreText, { color: colors.textSecondary }]}>{g}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>

        {details.overview ? (
          <View style={styles.overviewWrap}>
            <Text
              style={[styles.overview, { color: colors.textSecondary }]}
              numberOfLines={overviewExpanded ? undefined : 3}
            >
              {details.overview}
            </Text>
            {details.overview.length > 160 ? (
              <Pressable onPress={() => setOverviewExpanded((v) => !v)} hitSlop={6}>
                <Text style={[styles.overviewMore, { color: colors.accentInk }]}>
                  {overviewExpanded ? 'Voir moins' : 'Voir plus'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Status selector */}
        <View style={[styles.segment, { backgroundColor: colors.surfaceAlt }]}>
          {STATUSES.map((s) => {
            const active = entry?.status === s;
            return (
              <Pressable
                key={s}
                onPress={() => changeStatus(s)}
                style={[styles.segmentItem, active && { backgroundColor: colors.surface }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.segmentText,
                    { color: active ? colors.textPrimary : colors.textSecondary },
                  ]}
                >
                  {statusLabels[s]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Series Progress, from the copy */}
        {mediaType === 'tv' && entry && series && series.total > 0 ? (
          <View style={styles.progressBlock}>
            <View style={styles.progressLine}>
              <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                {series.nextEpisode
                  ? `Prochain : S${series.nextEpisode.seasonNumber}E${series.nextEpisode.episodeNumber}`
                  : 'À jour'}
              </Text>
              <Text style={[styles.progressText, { color: colors.textMeta }]}>
                {series.watched}/{series.total}
              </Text>
            </View>
            <ProgressBar
              progress={series.watched / series.total}
              color={accent}
              trackColor={colors.surfaceAlt}
              height={5}
              radius={3}
            />
          </View>
        ) : null}

        {/* NAS download */}
        {downloads.enabled ? (
          <DownloadRow
            idleLabel={mediaType === 'tv' ? 'Télécharger la série' : 'Télécharger sur le NAS'}
            state={mediaType === 'tv' ? downloads.seriesState() : downloads.stateOf()}
            disabled={downloads.pending}
            onPress={() =>
              startDownload(mediaType === 'tv' ? { type: 'series' } : { type: 'movie' })
            }
            onLongPress={() =>
              startDownload(mediaType === 'tv' ? { type: 'series' } : { type: 'movie' }, true)
            }
          />
        ) : null}

        {/* Rating */}
        {entry ? (
          <Pressable
            onPress={() => setRatingOpen(true)}
            style={[styles.ratingRow, { borderColor: colors.border }]}
            accessibilityRole="button"
          >
            <View>
              <Text style={[styles.ratingLabel, { color: colors.textSecondary }]}>Ta note</Text>
              {entry.rating ? (
                <View style={{ marginTop: 4 }}>
                  <RatingStars value={entry.rating} size={20} />
                </View>
              ) : (
                <Text style={[styles.ratingHint, { color: colors.textMeta }]}>
                  Pas encore notée
                </Text>
              )}
            </View>
            <Text style={[styles.ratingCta, { color: colors.accentInk }]}>
              {entry.rating ? 'Modifier' : 'Noter'}
            </Text>
          </Pressable>
        ) : null}

        {entry?.notes ? (
          <Text style={[styles.notes, { color: colors.textSecondary, borderColor: colors.border }]}>
            {entry.notes}
          </Text>
        ) : null}

        {/* Seasons & episodes */}
        {mediaType === 'tv' && !media.copy ? (
          <Text style={[styles.copyMissing, { color: colors.textMeta }]}>
            Épisodes indisponibles pour le moment.
          </Text>
        ) : null}
        {mediaType === 'tv'
          ? seasons.map((season) => {
              // Base progress + the "mark season" toggle on aired episodes only,
              // so an ongoing season can reach 100% before all episodes exist.
              const airedEps = season.episodes.filter((ep) => series?.isAired(ep));
              const total = airedEps.length;
              const watched = airedEps.filter((ep) => media.isMarked(ep)).length;
              const frac = total ? watched / total : 0;
              const open = isSeasonOpen(season.seasonNumber);
              return (
                <View key={season.seasonNumber} style={styles.season}>
                  <Pressable
                    style={styles.seasonHeader}
                    onPress={() => toggleSeasonOpen(season.seasonNumber)}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={open ? 'chevron-down' : 'chevron-forward'}
                      size={18}
                      color={colors.textMeta}
                      style={styles.seasonChevron}
                    />
                    <Text style={[styles.seasonName, { color: colors.textPrimary }]}>
                      {season.name}
                    </Text>
                    <View style={styles.seasonRight}>
                      <Text style={[styles.seasonCount, { color: colors.textMeta }]}>
                        {watched}/{total}
                      </Text>
                      {downloads.enabled && airedEps.length > 0 ? (
                        <DownloadIcon
                          state={downloads.stateOf(airedEps)}
                          disabled={downloads.pending}
                          onPress={() =>
                            startDownload({ type: 'season', seasonNumber: season.seasonNumber })
                          }
                          onLongPress={() =>
                            startDownload(
                              { type: 'season', seasonNumber: season.seasonNumber },
                              true,
                            )
                          }
                        />
                      ) : null}
                      <Pressable
                        onPress={() => toggleSeason(airedEps)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={
                          watched === total ? 'Décocher la saison' : 'Marquer la saison vue'
                        }
                        style={[
                          styles.seasonCheck,
                          {
                            borderColor: watched > 0 ? accent : colors.border,
                            backgroundColor:
                              total > 0 && watched === total ? accent : 'transparent',
                          },
                        ]}
                      >
                        {total > 0 && watched === total ? (
                          <Ionicons name="checkmark" size={17} color="#fff" />
                        ) : watched > 0 ? (
                          <View style={[styles.partialDash, { backgroundColor: accent }]} />
                        ) : null}
                      </Pressable>
                    </View>
                  </Pressable>
                  {open ? (
                    <Animated.View entering={FadeIn.duration(160)}>
                      <ProgressBar
                        progress={frac}
                        color={accent}
                        trackColor={colors.surfaceAlt}
                        height={5}
                        radius={3}
                        style={{ marginBottom: 10 }}
                      />
                      {season.episodes.map((ep) => {
                        const isWatched = media.isMarked(ep);
                        const unaired = !series?.isAired(ep);
                        // Aired episodes toggle freely; an unaired one stays tappable
                        // only to *unmark* it if it was checked by mistake (self-heal).
                        const canToggle = !unaired || isWatched;
                        return (
                          <Pressable
                            key={`${ep.seasonNumber}-${ep.episodeNumber}`}
                            onPress={() => (canToggle ? toggleEpisode(ep) : undefined)}
                            disabled={!canToggle}
                            style={styles.episode}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: isWatched, disabled: !canToggle }}
                          >
                            <Text
                              style={[
                                styles.episodeText,
                                {
                                  color: unaired
                                    ? colors.textMeta
                                    : isWatched
                                      ? colors.textMeta
                                      : colors.textPrimary,
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {ep.episodeNumber}. {ep.title}
                            </Text>
                            {unaired && ep.airDate ? (
                              <Text style={[styles.episodeDate, { color: colors.textMeta }]}>
                                {airDateLabel(ep.airDate)}
                              </Text>
                            ) : null}
                            {downloads.enabled && !unaired ? (
                              <View style={styles.episodeDownload}>
                                <DownloadIcon
                                  state={downloads.stateOf([ep])}
                                  disabled={downloads.pending}
                                  onPress={() =>
                                    startDownload({
                                      type: 'episode',
                                      seasonNumber: ep.seasonNumber,
                                      episodeNumber: ep.episodeNumber,
                                    })
                                  }
                                  onLongPress={() =>
                                    startDownload(
                                      {
                                        type: 'episode',
                                        seasonNumber: ep.seasonNumber,
                                        episodeNumber: ep.episodeNumber,
                                      },
                                      true,
                                    )
                                  }
                                />
                              </View>
                            ) : null}
                            {unaired && !isWatched ? (
                              <View style={[styles.checkbox, { borderColor: 'transparent' }]}>
                                <Ionicons name="time-outline" size={18} color={colors.textMeta} />
                              </View>
                            ) : (
                              <View
                                style={[
                                  styles.checkbox,
                                  {
                                    borderColor: isWatched ? accent : colors.border,
                                    backgroundColor: isWatched ? accent : 'transparent',
                                  },
                                ]}
                              >
                                {isWatched ? (
                                  <Ionicons name="checkmark" size={15} color="#fff" />
                                ) : null}
                              </View>
                            )}
                          </Pressable>
                        );
                      })}
                    </Animated.View>
                  ) : null}
                </View>
              );
            })
          : null}

        <View style={{ height: 40 }} />
      </ScrollView>

      <RatingSheet
        visible={ratingOpen}
        title={details.title}
        initialRating={entry?.rating}
        initialNotes={entry?.notes}
        onSubmit={submitRating}
        onSkip={() => setRatingOpen(false)}
      />
      <RecommendSheet
        visible={recommendOpen}
        summary={details}
        onClose={() => setRecommendOpen(false)}
        onSent={(count) => {
          setRecommendOpen(false);
          setToast({
            message: count > 1 ? `Recommandé à ${count} amis` : 'Recommandation envoyée',
          });
        }}
      />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  notFoundTitle: { fontSize: 19, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  notFoundText: { fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 18 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 44,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  content: { paddingHorizontal: 20 },
  hero: { flexDirection: 'row', marginBottom: 16 },
  heroText: { flex: 1, marginLeft: 16 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
  meta: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  release: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  genreChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  genreText: { fontSize: 11, fontWeight: '600' },
  overviewWrap: { marginBottom: 18 },
  overview: { fontSize: 14, lineHeight: 21 },
  overviewMore: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  segment: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  segmentItem: {
    flex: 1,
    height: 38,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 14, fontWeight: '600' },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  ratingLabel: { fontSize: 13, fontWeight: '600' },
  ratingHint: { fontSize: 14, marginTop: 4 },
  ratingCta: { fontSize: 15, fontWeight: '700' },
  notes: {
    fontSize: 14,
    lineHeight: 20,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  progressBlock: { marginBottom: 16, gap: 6 },
  progressLine: { flexDirection: 'row', justifyContent: 'space-between' },
  progressText: { fontSize: 13, fontWeight: '600' },
  copyMissing: { fontSize: 14, marginTop: 20 },
  season: { marginTop: 20 },
  seasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  seasonChevron: { marginRight: 6 },
  seasonName: { fontSize: 16, fontWeight: '700', flex: 1 },
  seasonRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  seasonCount: { fontSize: 13, fontWeight: '600' },
  seasonCheck: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partialDash: { width: 12, height: 2.5, borderRadius: 2 },
  episode: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  episodeText: { flex: 1, fontSize: 15, fontWeight: '500' },
  episodeDate: { fontSize: 12, fontWeight: '600', marginLeft: 8 },
  episodeDownload: { marginLeft: 12 },
});
