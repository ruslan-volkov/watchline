import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { useTheme } from '@/contexts/ThemeContext';
import { alertEpisodesNotSaved } from '@/lib/alerts';
import { successHaptic, tapHaptic } from '@/lib/haptics';
import { episodeCode } from '@/lib/testIds';
import { type EntryChange, type MarkResult, useMarkFlow, useMedia } from '@watchline/client';
import { type CopyEpisode, numberedSeasons } from '@watchline/domain';

export const startsUnmarked = (change: EntryChange) =>
  change.entry.status === 'watching' && change.marks.length === 0;

interface Props {
  tmdbId: number;
  title: string;
  tracked: boolean;
  onMarked: (marked: MarkResult) => void;
  onClose: () => void;
}

export function LastWatchedPicker({ tmdbId, title, tracked, onMarked, onClose }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <>
      <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
        {title}
      </Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>{t('lastWatched.question')}</Text>
      {tracked ? (
        <Episodes tmdbId={tmdbId} onMarked={onMarked} onClose={onClose} />
      ) : (
        <Waiting>
          <ActivityIndicator color={colors.accentInk} />
        </Waiting>
      )}
      <Pressable
        onPress={onClose}
        testID="last-watched-later"
        style={styles.link}
        accessibilityRole="button"
      >
        <Text style={[styles.linkText, { color: colors.textSecondary }]}>
          {t('lastWatched.later')}
        </Text>
      </Pressable>
    </>
  );
}

const Waiting = ({ children }: { children: ReactNode }) => (
  <View style={styles.waiting}>{children}</View>
);

const isUpTo = (episode: CopyEpisode, last: CopyEpisode) =>
  episode.seasonNumber < last.seasonNumber ||
  (episode.seasonNumber === last.seasonNumber && episode.episodeNumber <= last.episodeNumber);

function Episodes({ tmdbId, onMarked, onClose }: Pick<Props, 'tmdbId' | 'onMarked' | 'onClose'>) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const media = useMedia({ mediaType: 'tv', tmdbId });
  const marking = useMarkFlow(media);
  const [openSeason, setOpenSeason] = useState<number | null>(null);
  const [last, setLast] = useState<CopyEpisode | null>(null);
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);

  const { progress } = media;
  const lastAired = progress?.lastAired ?? null;
  const nothingAired = progress !== null && lastAired === null;
  useEffect(() => {
    if (nothingAired) onClose();
  }, [nothingAired, onClose]);

  if (!progress || !lastAired) {
    return (
      <Waiting>
        {media.isLoading || nothingAired ? (
          <ActivityIndicator color={colors.accentInk} />
        ) : (
          <Text style={[styles.unavailable, { color: colors.textMeta }]}>
            {t('media.episodesUnavailable')}
          </Text>
        )}
      </Waiting>
    );
  }

  const seasons = numberedSeasons(media.copy).filter((s) => s.episodes.some(progress.isAired));
  const season = seasons.find((s) => s.seasonNumber === openSeason) ?? seasons[0];

  const markUpTo = async (episode: CopyEpisode) => {
    if (sending.current) return;
    sending.current = true;
    setSaving(true);
    try {
      const marked = await marking.mark(episode, { withEarlier: true });
      successHaptic();
      onMarked(marked);
    } catch (e) {
      alertEpisodesNotSaved(e);
    } finally {
      sending.current = false;
      setSaving(false);
    }
  };

  return (
    <>
      {seasons.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.seasons}
          contentContainerStyle={styles.seasonsContent}
        >
          {seasons.map((s) => {
            const selected = s === season;
            return (
              <Pressable
                key={s.seasonNumber}
                onPress={() => setOpenSeason(s.seasonNumber)}
                testID={`last-watched-season-${s.seasonNumber}`}
                accessibilityRole="button"
                accessibilityLabel={s.name}
                accessibilityState={{ selected }}
                style={[
                  styles.season,
                  { backgroundColor: selected ? colors.textPrimary : colors.surfaceAlt },
                ]}
              >
                <Text
                  style={[
                    styles.seasonText,
                    { color: selected ? colors.surface : colors.textSecondary },
                  ]}
                >
                  {t('lastWatched.season', { season: s.seasonNumber })}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      <ScrollView
        key={season?.seasonNumber}
        style={styles.episodes}
        contentContainerStyle={styles.episodesContent}
      >
        {season?.episodes.map((ep) => {
          const aired = progress.isAired(ep);
          const selected =
            last?.seasonNumber === ep.seasonNumber && last.episodeNumber === ep.episodeNumber;
          const covered = aired && last !== null && isUpTo(ep, last);
          return (
            <Pressable
              key={ep.episodeNumber}
              onPress={() => {
                tapHaptic();
                setLast(ep);
              }}
              disabled={!aired || saving}
              testID={`last-watched-${episodeCode(ep)}`}
              accessibilityRole="button"
              accessibilityLabel={`${ep.episodeNumber}. ${ep.title}`}
              accessibilityState={{ selected, disabled: !aired || saving }}
              style={[
                styles.episode,
                {
                  borderColor: covered ? colors.accentInk : colors.controlBorder,
                  backgroundColor: selected
                    ? colors.accent
                    : covered
                      ? colors.surfaceAlt
                      : 'transparent',
                  opacity: aired ? 1 : 0.35,
                },
              ]}
            >
              <Text
                style={[
                  styles.episodeText,
                  { color: selected ? colors.accentText : colors.textPrimary },
                ]}
              >
                {ep.episodeNumber}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={[styles.chosen, { color: colors.textSecondary }]} numberOfLines={1}>
        {last ? `${last.episodeNumber}. ${last.title}` : ' '}
      </Text>
      <Button
        label={
          last
            ? t('lastWatched.markUpTo', { season: last.seasonNumber, episode: last.episodeNumber })
            : t('lastWatched.choose')
        }
        testID="last-watched-confirm"
        disabled={!last}
        loading={saving}
        onPress={() => last && void markUpTo(last)}
      />
      <Pressable
        onPress={() => void markUpTo(lastAired)}
        disabled={saving}
        testID="last-watched-caught-up"
        style={styles.link}
        accessibilityRole="button"
      >
        <Text style={[styles.linkText, { color: colors.accentInk }]}>
          {t('lastWatched.caughtUp')}
        </Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '700' },
  sub: { fontSize: 14, marginTop: 4, marginBottom: 16 },
  waiting: { height: 220, alignItems: 'center', justifyContent: 'center' },
  unavailable: { fontSize: 14, textAlign: 'center' },
  seasons: { flexGrow: 0, marginBottom: 14 },
  seasonsContent: { gap: 8 },
  season: {
    height: 36,
    minWidth: 48,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seasonText: { fontSize: 14, fontWeight: '700' },
  episodes: { flexGrow: 0, maxHeight: 212 },
  episodesContent: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  episode: {
    width: 52,
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  episodeText: { fontSize: 15, fontWeight: '700' },
  chosen: { fontSize: 14, marginVertical: 12 },
  link: { alignItems: 'center', paddingTop: 14 },
  linkText: { fontSize: 15, fontWeight: '600' },
});
