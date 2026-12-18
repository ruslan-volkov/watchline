import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PosterPlaceholder } from '@/components/PosterPlaceholder';
import { useTheme } from '@/contexts/ThemeContext';
import { type MediaDetails, type MediaType, releaseLine } from '@watchline/domain';
import { releaseText } from '@/lib/i18n';
import { mediaMetaText } from './mediaCopy';
import { useNow } from '@watchline/client';

interface Props {
  details: MediaDetails;
  mediaType: MediaType;
  seasonCount: number;
  seed: string;
}

export function MediaHero({ details, mediaType, seasonCount, seed }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [overviewExpanded, setOverviewExpanded] = useState(false);
  const now = useNow();

  const meta = mediaMetaText({
    mediaType,
    releaseDate: details.releaseDate,
    runtimeMinutes: details.runtimeMinutes,
    seasonCount,
  });
  const genres = (details.genres ?? []).slice(0, 3);
  const release = releaseLine(details, now);

  return (
    <>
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
            {meta}
          </Text>
          {release ? (
            <Text
              style={[
                styles.release,
                { color: release.upcoming ? colors.accentInk : colors.textSecondary },
              ]}
            >
              {releaseText(release)}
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
                {overviewExpanded ? t('mediaHero.less') : t('mediaHero.more')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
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
});
