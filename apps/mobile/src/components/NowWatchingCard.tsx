import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PosterPlaceholder } from '@/components/PosterPlaceholder';
import { ProgressBar } from '@/components/ProgressBar';
import { useMarkCelebration } from '@/components/Spray';
import { useTheme } from '@/contexts/ThemeContext';
import { tapHaptic } from '@/lib/haptics';

interface Props {
  seed: string;
  title: string;
  posterPath?: string | null;
  /** Line under the title, e.g. "S2E3 · 5/8". */
  subtitle: string;
  /** 0..1 fraction watched. */
  progress: number;
  width: number;
  onPress?: () => void;
  /** Tap-only check (never swipe — conflicts with the horizontal carousel). */
  onCheck?: () => void;
  /** Marking the Next Episode from the check makes its Season fully Marked: the check throws
   *  the Season confetti instead of the spray. */
  completesSeason?: boolean;
}

/** "En cours" card: poster + thin progress bar + overlay check button, which plays the spray,
 *  or the Season confetti, when it Marks (see `useMarkCelebration`). */
export function NowWatchingCard({
  seed,
  title,
  posterPath,
  subtitle,
  progress,
  width,
  onPress,
  onCheck,
  completesSeason,
}: Props) {
  const { colors } = useTheme();
  const posterH = Math.round(width * 1.5);
  const clamped = Math.max(0, Math.min(1, progress));
  const { anchorRef, bounceStyle, celebrate } = useMarkCelebration();

  return (
    <Pressable onPress={onPress} style={{ width }} accessibilityRole="button">
      <View>
        <PosterPlaceholder
          seed={seed}
          title={title}
          posterPath={posterPath}
          width={width}
          height={posterH}
        />
        {onCheck ? (
          <Animated.View style={[styles.check, bounceStyle]}>
            <Pressable
              ref={anchorRef}
              onPress={() => {
                tapHaptic();
                celebrate({ completesSeason });
                onCheck();
              }}
              hitSlop={8}
              style={[styles.checkButton, { backgroundColor: colors.overlay }]}
              accessibilityRole="button"
              accessibilityLabel="Marquer le prochain épisode vu"
            >
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
            </Pressable>
          </Animated.View>
        ) : null}
        <ProgressBar
          progress={clamped}
          color={colors.accentInk}
          trackColor={colors.overlay}
          height={4}
          radius={0}
          style={styles.track}
        />
      </View>
      <Text numberOfLines={1} style={[styles.title, { color: colors.textPrimary }]}>
        {title}
      </Text>
      <Text numberOfLines={1} style={[styles.subtitle, { color: colors.textSecondary }]}>
        {subtitle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  check: { position: 'absolute', top: 8, right: 8 },
  checkButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  title: { fontSize: 14, fontWeight: '600', marginTop: 6 },
  subtitle: { fontSize: 12, fontWeight: '500', marginTop: 1 },
});
