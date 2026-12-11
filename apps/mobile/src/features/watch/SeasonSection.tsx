import { Ionicons } from '@expo/vector-icons';
import { useRef } from 'react';
import { type HostInstance, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ProgressBar } from '@/components/ProgressBar';
import { useTheme } from '@/contexts/ThemeContext';
import { DownloadIcon } from '@/features/nas/DownloadControls';
import { airDateLabel, type CopyEpisode, type CopySeason, type MarkRef } from '@watchline/domain';
import { type DownloadScope, type useDownloads, useNow } from '@watchline/client';

interface Props {
  season: CopySeason;
  /** The Season's Aired Episodes, and how many of them are Marked. */
  aired: CopyEpisode[];
  watched: number;
  open: boolean;
  onToggleOpen: () => void;
  isMarked: (episode: MarkRef) => boolean;
  isAired: (episode: CopyEpisode) => boolean;
  downloads: ReturnType<typeof useDownloads>;
  onDownload: (scope: DownloadScope, askForProfile?: boolean) => void;
  /** The Season's check: Mark every Aired Episode, or take them all back. `check` is the
   *  Season's check box, for the Season confetti to start from. */
  onToggleSeason: (check: HostInstance | null) => void;
  /** `check` is the Episode's check box, for the Season confetti to start from. */
  onToggleEpisode: (episode: CopyEpisode, check: HostInstance | null) => void;
}

const episodeKey = (ep: CopyEpisode) => `${ep.seasonNumber}-${ep.episodeNumber}`;

const checkLabel = (special: boolean, allMarked: boolean) =>
  special
    ? allMarked
      ? 'Décocher les épisodes spéciaux'
      : 'Marquer les épisodes spéciaux vus'
    : allMarked
      ? 'Décocher la saison'
      : 'Marquer la saison vue';

/** One Season, or the Specials, on the detail screen: its header with Progress and check, and its Episodes. */
export function SeasonSection({
  season,
  aired,
  watched,
  open,
  onToggleOpen,
  isMarked,
  isAired,
  downloads,
  onDownload,
  onToggleSeason,
  onToggleEpisode,
}: Props) {
  const { colors } = useTheme();
  const now = useNow();
  // Progress and the Season's check count Aired Episodes only, so a Season still airing
  // can reach 100% before all of its Episodes exist.
  const total = aired.length;
  const allMarked = total > 0 && watched === total;
  const frac = total ? watched / total : 0;
  const seasonCheck = useRef<HostInstance>(null);
  const episodeChecks = useRef(new Map<string, HostInstance>());
  return (
    <View style={styles.season}>
      <Pressable style={styles.seasonHeader} onPress={onToggleOpen} accessibilityRole="button">
        <Ionicons
          name={open ? 'chevron-down' : 'chevron-forward'}
          size={18}
          color={colors.textMeta}
          style={styles.seasonChevron}
        />
        <Text style={[styles.seasonName, { color: colors.textPrimary }]}>{season.name}</Text>
        <View style={styles.seasonRight}>
          <Text style={[styles.seasonCount, { color: colors.textMeta }]}>
            {watched}/{total}
          </Text>
          {/* Sonarr downloads Specials one at a time only (requestSeries in packages/client). */}
          {downloads.enabled && aired.length > 0 && !season.isSpecial ? (
            <DownloadIcon
              state={downloads.stateOf(aired)}
              disabled={downloads.pending}
              onPress={() => onDownload({ type: 'season', seasonNumber: season.seasonNumber })}
              onLongPress={() =>
                onDownload({ type: 'season', seasonNumber: season.seasonNumber }, true)
              }
            />
          ) : null}
          {total > 0 ? (
            <Pressable
              ref={seasonCheck}
              onPress={() => onToggleSeason(seasonCheck.current)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={checkLabel(season.isSpecial, allMarked)}
              style={[
                styles.seasonCheck,
                {
                  borderColor: watched > 0 ? colors.accentInk : colors.border,
                  backgroundColor: allMarked ? colors.accent : 'transparent',
                },
              ]}
            >
              {allMarked ? (
                <Ionicons name="checkmark" size={17} color={colors.accentText} />
              ) : watched > 0 ? (
                <View style={[styles.partialDash, { backgroundColor: colors.accentInk }]} />
              ) : null}
            </Pressable>
          ) : null}
        </View>
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.duration(160)}>
          <ProgressBar
            progress={frac}
            color={colors.accentInk}
            trackColor={colors.surfaceAlt}
            height={5}
            radius={3}
            style={{ marginBottom: 10 }}
          />
          {season.episodes.map((ep) => {
            const isWatched = isMarked(ep);
            const unaired = !isAired(ep);
            // Aired episodes toggle freely; an unaired one stays tappable
            // only to *unmark* it if it was checked by mistake (self-heal).
            const canToggle = !unaired || isWatched;
            return (
              <Pressable
                key={episodeKey(ep)}
                onPress={() =>
                  canToggle
                    ? onToggleEpisode(ep, episodeChecks.current.get(episodeKey(ep)) ?? null)
                    : undefined
                }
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
                    {airDateLabel(ep.airDate, now)}
                  </Text>
                ) : null}
                {downloads.enabled && !unaired ? (
                  <View style={styles.episodeDownload}>
                    <DownloadIcon
                      state={downloads.stateOf([ep])}
                      disabled={downloads.pending}
                      onPress={() =>
                        onDownload({
                          type: 'episode',
                          seasonNumber: ep.seasonNumber,
                          episodeNumber: ep.episodeNumber,
                        })
                      }
                      onLongPress={() =>
                        onDownload(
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
                    ref={(check) => {
                      if (check) episodeChecks.current.set(episodeKey(ep), check);
                      else episodeChecks.current.delete(episodeKey(ep));
                    }}
                    style={[
                      styles.checkbox,
                      {
                        borderColor: isWatched ? colors.accentInk : colors.border,
                        backgroundColor: isWatched ? colors.accent : 'transparent',
                      },
                    ]}
                  >
                    {isWatched ? (
                      <Ionicons name="checkmark" size={15} color={colors.accentText} />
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
}

const styles = StyleSheet.create({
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
