import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { ProgressBar } from '@/components/ProgressBar';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';
import { posterColor, posterTextColor } from '@/theme/posterColors';
import type { Density } from '@watchline/tokens';

interface Props {
  seed: string;
  title: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  subtitle: string;
  onPress?: () => void;
  right?: React.ReactNode;
  progress?: number;
  footer?: React.ReactNode;
  overlay?: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

export function cardRowGap(density: Density): number {
  return density === 'compact' ? 4 : 6;
}

export function CardRow({
  seed,
  title,
  posterPath,
  backdropPath,
  subtitle,
  onPress,
  right,
  progress,
  footer,
  overlay,
  style,
  testID,
}: Props) {
  const { colors, scheme } = useTheme();
  const { spacing, density } = useDensity();
  const compact = density === 'compact';
  const posterW = compact ? 38 : 46;
  const posterH = Math.round(posterW * 1.5);
  const image = posterPath ?? backdropPath ?? null;
  // bg and surface are nearly identical in light mode, so the card needs a
  // hairline + soft shadow to read as elevated.
  const dark = scheme === 'dark';

  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      // A footer holds controls of its own, which an accessible card would swallow
      // into a single element.
      accessible={footer ? false : undefined}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: spacing.posterRadius,
          padding: compact ? 7 : 9,
          marginBottom: cardRowGap(density),
          shadowOpacity: dark ? 0 : 0.06,
          opacity: pressed && onPress ? 0.75 : 1,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {image ? (
          <Image
            source={{ uri: image }}
            style={{ width: posterW, height: posterH, borderRadius: compact ? 6 : 8 }}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View
            style={[
              styles.center,
              {
                width: posterW,
                height: posterH,
                borderRadius: compact ? 6 : 8,
                backgroundColor: posterColor(seed, scheme),
              },
            ]}
          >
            <Text style={[styles.initial, { color: posterTextColor(seed, scheme) }]}>
              {title.trim().charAt(0).toUpperCase() || '?'}
            </Text>
          </View>
        )}

        <View style={[styles.text, { marginLeft: spacing.md }]}>
          <Text
            numberOfLines={1}
            style={[styles.title, compact && styles.titleCompact, { color: colors.textPrimary }]}
          >
            {title}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.subtitle,
              compact && styles.subtitleCompact,
              { color: colors.textSecondary },
            ]}
          >
            {subtitle}
          </Text>
        </View>

        {right ? <View style={{ marginLeft: spacing.sm }}>{right}</View> : null}
      </View>

      {progress !== undefined ? (
        <ProgressBar
          progress={progress}
          color={colors.accentInk}
          trackColor={colors.surfaceAlt}
          height={4}
          style={{ marginTop: compact ? 8 : 10 }}
        />
      ) : null}

      {footer}

      {overlay}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 24, fontWeight: '800' },
  text: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  titleCompact: { fontSize: 15, marginBottom: 1 },
  subtitle: { fontSize: 13, fontWeight: '500' },
  subtitleCompact: { fontSize: 12 },
});
