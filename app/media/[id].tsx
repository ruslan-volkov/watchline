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

import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { RatingSheet } from '@/components/RatingSheet';
import { RatingStars } from '@/components/RatingStars';
import { Toast, type ToastState } from '@/components/Toast';
import { useTheme } from '@/contexts/ThemeContext';
import { DownloadRow } from '@/features/nas/DownloadControls';
import { type ChooseProfile, type DownloadScope, useDownloads } from '@/features/nas/useDownloads';
import { RecommendSheet } from '@/features/recommendations/RecommendSheet';
import type { EntryChange } from '@/features/watch/api';
import { entryErrorMessage } from '@/features/watch/entryError';
import { numberedSeasons } from '@/features/watch/mediaCopy';
import { SeasonSection } from '@/features/watch/SeasonSection';
import type { MarkRef } from '@/features/watch/seriesProgress';
import { useMedia } from '@/features/watch/useMedia';
import { useRatingOffer } from '@/features/watch/useRatingOffer';
import { mediaProvider } from '@/media/provider';
import { successHaptic, tapHaptic } from '@/lib/haptics';
import { posterAccentColor } from '@/theme/posterColors';
import { MediaHero } from '@/features/media/MediaHero';
import { mediaKeys } from '@/features/media/mediaKeys';
import { statusLabels } from '@/theme/tokens';
import type { MediaType, WatchStatus } from '@/media/types';

const STATUSES: WatchStatus[] = ['plan_to_watch', 'watching', 'completed', 'dropped'];

export default function MediaDetail() {
  const { colors, scheme } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; type: string }>();
  const tmdbId = Number(params.id);
  const mediaType = (params.type as MediaType) ?? 'movie';

  const media = useMedia({ mediaType, tmdbId });
  const entry = media.entry ?? undefined;
  const seasons = useMemo(() => numberedSeasons(media.copy), [media.copy]);
  const series = media.progress;

  const { data: details, isLoading } = useQuery({
    queryKey: mediaKeys.detail(mediaType, tmdbId),
    queryFn: () => mediaProvider.getDetails(tmdbId, mediaType),
  });

  const downloads = useDownloads(tmdbId, mediaType);

  const rating = useRatingOffer('media_detail');
  const [recommendOpen, setRecommendOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Per-Season taps override which Season is open by default.
  const [seasonOverrides, setSeasonOverrides] = useState<Record<number, boolean>>({});
  const defaultOpenSeason = series?.defaultSeason ?? null;
  const isSeasonOpen = (n: number) => seasonOverrides[n] ?? n === defaultOpenSeason;
  const toggleSeasonOpen = (n: number) =>
    setSeasonOverrides((o) => ({ ...o, [n]: !(o[n] ?? n === defaultOpenSeason) }));

  const seed = `${tmdbId}`;
  const title = details?.title ?? '';

  const changeStatus = async (status: WatchStatus) => {
    try {
      rating.offer(await media.setStatus(status), title);
    } catch (e) {
      Alert.alert('Statut non enregistré', entryErrorMessage(e));
    }
  };

  const submitRating = async (value: number | null, notes: string | null) => {
    await media.rate(value, notes);
    rating.close();
  };

  // A refused Mark or Unmark has already been rolled back on screen; say why.
  const saveMarks = async (save: Promise<EntryChange>) => {
    try {
      rating.offer(await save, title);
    } catch (e) {
      Alert.alert('Épisodes non enregistrés', entryErrorMessage(e));
    }
  };

  const markWithEarlier = async (ref: MarkRef) => {
    tapHaptic();
    try {
      const marked = await media.mark(ref, { withEarlier: true });
      rating.offer(marked.change, title);
      setToast({
        message: `${marked.episodes.length} épisodes marqués vus`,
        onUndo: () =>
          void marked.undo().catch((e: unknown) => {
            Alert.alert('Épisodes non enregistrés', entryErrorMessage(e));
          }),
      });
    } catch (e) {
      Alert.alert('Épisodes non enregistrés', entryErrorMessage(e));
    }
  };

  const toggleEpisode = async (ref: MarkRef) => {
    if (media.isMarked(ref)) {
      await saveMarks(media.unmark(ref));
      return;
    }
    const markOne = async () => {
      tapHaptic();
      await saveMarks(media.mark(ref).then((marked) => marked.change));
    };
    const earlier = series?.earlierUnwatched(ref).length ?? 0;
    if (earlier === 0) {
      await markOne();
      return;
    }
    // Earlier Episodes aren't Marked (skipping ahead, or an anthology where Seasons stand
    // alone): ask before a Cascade.
    Alert.alert(
      'Épisodes précédents non vus',
      `${earlier} épisode${earlier > 1 ? 's' : ''} avant S${ref.seasonNumber}E${ref.episodeNumber} ${
        earlier > 1 ? 'ne sont pas vus' : 'n’est pas vu'
      }. Que veux-tu marquer ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Seulement celui-ci', onPress: () => void markOne() },
        { text: 'Celui-ci + les précédents', onPress: () => void markWithEarlier(ref) },
      ],
    );
  };

  const toggleSeason = async (seasonNumber: number, allMarked: boolean) => {
    if (allMarked) {
      await saveMarks(media.unmarkSeason(seasonNumber));
      return;
    }
    successHaptic();
    await saveMarks(media.markSeason(seasonNumber));
  };

  // The Quality Profile for one Download Request, picked on a long press; the haptic
  // marks the request going out, as a plain tap does.
  const chooseProfile: ChooseProfile = ({ profiles, defaultId }) =>
    new Promise((resolve) => {
      const pick = (choice: number | undefined) => {
        tapHaptic();
        resolve(choice);
      };
      Alert.alert(
        'Profil de qualité',
        'Pour ce téléchargement uniquement.',
        [
          ...profiles.map((p) => ({
            text: p.id === defaultId ? `${p.name} (défaut)` : p.name,
            onPress: () => pick(p.id === defaultId ? undefined : p.id),
          })),
          { text: 'Annuler', style: 'cancel' as const, onPress: () => resolve(null) },
        ],
        { cancelable: true, onDismiss: () => resolve(null) },
      );
    });

  // Tap asks the NAS for the title with its default quality profile; a long
  // press lets the user pick another one first.
  const startDownload = async (scope: DownloadScope, choose = false) => {
    if (downloads.pending) return;
    if (!choose) tapHaptic();
    const outcome = await downloads.request(scope, choose ? chooseProfile : undefined);
    if (outcome.kind === 'requested') setToast({ message: outcome.message });
    else if (outcome.kind === 'failed') Alert.alert('Téléchargement impossible', outcome.message);
    else if (outcome.kind === 'profilesUnavailable')
      Alert.alert('Profils indisponibles', outcome.message);
  };

  const confirmRemove = () => {
    if (!entry) return;
    Alert.alert('Retirer ce titre ?', 'Il sera retiré de ton suivi et de ta watchlist.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => {
          await media.remove();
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
                onPress={() => void media.pause(!entry.snoozed).catch(() => {})}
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
        <MediaHero
          details={details}
          mediaType={mediaType}
          seasonCount={seasons.length}
          seed={seed}
        />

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
            onPress={() => rating.open({ entryId: entry.id, title })}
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
              const { aired, airedUnwatched } = series?.season(season.seasonNumber) ?? {
                aired: [],
                airedUnwatched: [],
              };
              const watched = aired.length - airedUnwatched.length;
              return (
                <SeasonSection
                  key={season.seasonNumber}
                  season={season}
                  aired={aired}
                  watched={watched}
                  open={isSeasonOpen(season.seasonNumber)}
                  onToggleOpen={() => toggleSeasonOpen(season.seasonNumber)}
                  isMarked={media.isMarked}
                  isAired={(ep) => series?.isAired(ep) ?? false}
                  accent={accent}
                  downloads={downloads}
                  onDownload={(scope, choose) => void startDownload(scope, choose)}
                  onToggleSeason={() =>
                    void toggleSeason(season.seasonNumber, watched === aired.length)
                  }
                  onToggleEpisode={(ep) => void toggleEpisode(ep)}
                />
              );
            })
          : null}

        <View style={{ height: 40 }} />
      </ScrollView>

      <RatingSheet
        {...rating.sheet}
        initialRating={entry?.rating}
        initialNotes={entry?.notes}
        onSubmit={submitRating}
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
});
