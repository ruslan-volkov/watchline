import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  type HostInstance,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { useSeasonConfetti } from '@/components/Confetti';
import { ProgressBar } from '@/components/ProgressBar';
import { RatingSheet } from '@/components/RatingSheet';
import { RatingStars } from '@/components/RatingStars';
import { Toast, type ToastState } from '@/components/Toast';
import { useTheme } from '@/contexts/ThemeContext';
import { DownloadRow } from '@/features/nas/DownloadControls';
import { useNasConfig } from '@/features/nas/NasConfigContext';
import { describeDownloadError, downloadOutcomeMessage } from '@/features/nas/arrCopy';
import { RecommendSheet } from '@/features/recommendations/RecommendSheet';
import {
  type EntryChange,
  type ChooseProfile,
  type DownloadScope,
  useDownloads,
  useMarkFlow,
  useMedia,
  useMediaDetails,
} from '@watchline/client';
import {
  type CopyEpisode,
  type MediaType,
  numberedSeasons,
  seriesProgressLine,
  seasonSections,
  type WatchStatus,
} from '@watchline/domain';
import { SeasonSection } from '@/features/watch/SeasonSection';
import { StatusSegments } from '@/features/watch/StatusSegments';
import { usePendingStatus } from '@/features/watch/usePendingStatus';
import { useRatingOffer } from '@/features/watch/useRatingOffer';
import { alertStatusNotSaved, askQualityProfile } from '@/lib/alerts';
import { successHaptic, tapHaptic } from '@/lib/haptics';
import { MediaHero } from '@/features/media/MediaHero';
import { entryErrorMessage, progressCounts, progressText } from '@/lib/i18n';
import { progressCode } from '@/lib/testIds';

export default function MediaDetail() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; type: string }>();
  const tmdbId = Number(params.id);
  const mediaType = (params.type as MediaType) ?? 'movie';

  const media = useMedia({ mediaType, tmdbId });
  const entry = media.entry ?? undefined;
  const seasons = useMemo(() => numberedSeasons(media.copy), [media.copy]);
  const sections = useMemo(() => seasonSections(media.copy), [media.copy]);
  const series = media.progress;
  const progressLine = series ? seriesProgressLine(series) : null;

  const marking = useMarkFlow(media);
  const { data: details, isLoading } = useMediaDetails({ mediaType, tmdbId });

  const { config: nasConfig } = useNasConfig();
  const downloads = useDownloads(tmdbId, mediaType, nasConfig);

  const rating = useRatingOffer('media_detail');
  const statusChange = usePendingStatus(entry?.status ?? null);
  const [recommendOpen, setRecommendOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [seasonOverrides, setSeasonOverrides] = useState<Record<number, boolean>>({});
  const defaultOpenSeason = series?.defaultSeason ?? null;
  const isSeasonOpen = (n: number) => seasonOverrides[n] ?? n === defaultOpenSeason;
  const toggleSeasonOpen = (n: number) =>
    setSeasonOverrides((o) => ({ ...o, [n]: !(o[n] ?? n === defaultOpenSeason) }));

  const seed = `${tmdbId}`;
  const title = details?.title ?? '';

  const changeStatus = (status: WatchStatus) =>
    void statusChange.run({
      status,
      send: () => media.setStatus(status),
      onSuccess: (change) => {
        successHaptic();
        rating.offer(change, title);
      },
      onFailure: alertStatusNotSaved,
    });

  const submitRating = async (value: number | null, notes: string | null) => {
    await media.rate(value, notes);
    rating.close();
  };

  const saveMarks = async (save: Promise<EntryChange>) => {
    try {
      rating.offer(await save, title);
    } catch (e) {
      Alert.alert('Épisodes non enregistrés', entryErrorMessage(e));
    }
  };

  const seasonConfetti = useSeasonConfetti();

  const markWithEarlier = async (ref: CopyEpisode, check: HostInstance | null) => {
    tapHaptic();
    seasonConfetti(check, marking.completesSeason(ref, { withEarlier: true }));
    try {
      const marked = await marking.mark(ref, { withEarlier: true });
      rating.offer(marked.change, title);
      setToast({
        code: 'episodes-marked',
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

  const toggleEpisode = async (ref: CopyEpisode, check: HostInstance | null) => {
    const tap = marking.tap(ref);
    if (tap.kind === 'unaired') return;
    if (tap.kind === 'unmark') {
      await saveMarks(marking.unmark(ref));
      return;
    }
    const markOne = async () => {
      tapHaptic();
      seasonConfetti(check, marking.completesSeason(ref));
      await saveMarks(marking.mark(ref).then((marked) => marked.change));
    };
    if (tap.kind === 'mark') {
      await markOne();
      return;
    }
    const { earlier } = tap;
    Alert.alert(
      'Épisodes précédents non vus',
      `${earlier} épisode${earlier > 1 ? 's' : ''} avant S${ref.seasonNumber}E${ref.episodeNumber} ${
        earlier > 1 ? 'ne sont pas vus' : 'n’est pas vu'
      }. Que veux-tu marquer ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Seulement celui-ci', onPress: () => void markOne() },
        { text: 'Celui-ci + les précédents', onPress: () => void markWithEarlier(ref, check) },
      ],
    );
  };

  const toggleSeason = async (
    seasonNumber: number,
    allMarked: boolean,
    check: HostInstance | null,
  ) => {
    if (allMarked) {
      await saveMarks(marking.unmarkSeason(seasonNumber));
      return;
    }
    successHaptic();
    seasonConfetti(check, marking.seasonCompletes(seasonNumber));
    await saveMarks(marking.markSeason(seasonNumber));
  };

  const chooseProfile: ChooseProfile = async (choice) => {
    const picked = await askQualityProfile(choice);
    if (picked.kind !== 'cancel') tapHaptic();
    return picked;
  };

  const startDownload = async (scope: DownloadScope, askForProfile = false) => {
    if (downloads.pending) return;
    if (!askForProfile) tapHaptic();
    try {
      const outcome = await downloads.request(scope, askForProfile ? chooseProfile : undefined);
      if (outcome.kind === 'requested') {
        setToast({
          code: `download-${outcome.result}`,
          message: downloadOutcomeMessage(outcome.result),
        });
      }
    } catch (e) {
      const { title, message } = describeDownloadError(e);
      Alert.alert(title, message);
    }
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

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          testID="media-back"
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <View style={styles.topActions}>
          <Pressable
            onPress={() => setRecommendOpen(true)}
            hitSlop={10}
            testID="media-recommend"
            accessibilityRole="button"
            accessibilityLabel="Recommander à un ami"
          >
            <Ionicons name="paper-plane-outline" size={22} color={colors.textSecondary} />
          </Pressable>
          {entry ? (
            <>
              <Pressable
                onPress={() => void media.pause(!entry.paused).catch(() => {})}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={entry.paused ? 'Reprendre' : 'Mettre en pause'}
              >
                <Ionicons
                  name={entry.paused ? 'play-circle-outline' : 'pause-circle-outline'}
                  size={24}
                  color={entry.paused ? colors.accentInk : colors.textSecondary}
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

        <StatusSegments stateOf={statusChange.stateOf} onChoose={changeStatus} />

        {mediaType === 'tv' && entry && series && progressLine && series.total > 0 ? (
          <View style={styles.progressBlock}>
            <View style={styles.progressLine}>
              <Text
                testID={`media-progress-${progressCode(progressLine)}`}
                style={[styles.progressText, { color: colors.textSecondary }]}
              >
                {progressText(progressLine)}
              </Text>
              <Text style={[styles.progressText, { color: colors.textMeta }]}>
                {progressCounts(progressLine)}
              </Text>
            </View>
            <ProgressBar
              progress={series.watched / series.total}
              color={colors.accentInk}
              trackColor={colors.surfaceAlt}
              height={5}
              radius={3}
            />
          </View>
        ) : null}

        {downloads.enabled ? (
          <DownloadRow
            testID="media-download"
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
          <Text
            testID="media-notes"
            style={[styles.notes, { color: colors.textSecondary, borderColor: colors.border }]}
          >
            {entry.notes}
          </Text>
        ) : null}

        {mediaType === 'tv' && !media.copy ? (
          <Text style={[styles.copyMissing, { color: colors.textMeta }]}>
            Épisodes indisponibles pour le moment.
          </Text>
        ) : null}
        {mediaType === 'tv'
          ? sections.map((season) => {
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
                  downloads={downloads}
                  onDownload={(scope, askForProfile) => void startDownload(scope, askForProfile)}
                  onToggleSeason={(check) =>
                    void toggleSeason(season.seasonNumber, watched === aired.length, check)
                  }
                  onToggleEpisode={(ep, check) => void toggleEpisode(ep, check)}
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
            code: 'recommendation-sent',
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
