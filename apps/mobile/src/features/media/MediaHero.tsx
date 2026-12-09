import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PosterPlaceholder } from '@/components/PosterPlaceholder';
import { useTheme } from '@/contexts/ThemeContext';
import { type MediaDetails, type MediaType, releaseLine } from '@watchline/domain';
import { releaseText } from '@/lib/i18n';
import { useNow } from '@watchline/client';

interface Props {
  details: MediaDetails;
  mediaType: MediaType;
  /** How many numbered Seasons the Series has; ignored for a Movie. */
  seasonCount: number;
  seed: string;
}

const formatRuntime = (m: number) => {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return h > 0 ? `${h}h${min ? ` ${min}` : ''}` : `${min} min`;
};

/** The top of a Media's detail screen: poster, title, meta line, release line, genres
 *  and the overview, which expands on tap. */
export function MediaHero({ details, mediaType, seasonCount, seed }: Props) {
  const { colors } = useTheme();
  const [overviewExpanded, setOverviewExpanded] = useState(false);
  const now = useNow();

  const metaParts: string[] = [mediaType === 'tv' ? 'Série' : 'Film'];
  if (details.releaseDate) metaParts.push(details.releaseDate.slice(0, 4));
  if (mediaType === 'movie' && details.runtimeMinutes) {
    metaParts.push(formatRuntime(details.runtimeMinutes));
  }
  if (mediaType === 'tv' && seasonCount > 0) {
    metaParts.push(`${seasonCount} saison${seasonCount > 1 ? 's' : ''}`);
  }
  const genres = (details.genres ?? []).slice(0, 3);
  // Where the title stands: a movie's release date, a series' return date, or
  // whether it is over for good.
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
            {metaParts.join(' · ')}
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
                {overviewExpanded ? 'Voir moins' : 'Voir plus'}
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
