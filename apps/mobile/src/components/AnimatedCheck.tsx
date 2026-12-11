import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useMarkCelebration } from '@/components/Spray';
import { type CheckMark, checkStaysFilled } from '@/components/checkMark';
import { useTheme } from '@/contexts/ThemeContext';
import { successHaptic } from '@/lib/haptics';

interface Props {
  /** Called when tapped (after the yellow fill starts). When it returns a promise that
   *  rejects, the check un-fills: the Mark was refused. */
  onMark: CheckMark;
  accessibilityLabel: string;
  /** The Mark makes a numbered Season fully Marked: the check throws the Season confetti
   *  instead of the spray. Read on tap. */
  completesSeason?: boolean;
}

/** Circular "mark watched" check with a yellow (`accent`) fill confirmation and the spray, or
 *  the Season confetti (see `useMarkCelebration`). Shared by the home Catch-up rows and the watchlist "En cours" rows.
 *
 *  It keeps its confirmed fill until unmounted: give it a `key` of the target it
 *  marks (e.g. the next episode), so a new target mounts a fresh, unfilled check.
 *  The one exception is a refused Mark (see `onMark`), which un-fills it in place. */
export function AnimatedCheck({ onMark, accessibilityLabel, completesSeason }: Props) {
  const { colors } = useTheme();
  const [confirmed, setConfirmed] = useState(false);
  const fill = useSharedValue(0);
  const { anchorRef, bounceStyle, celebrate } = useMarkCelebration();

  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: 0.6 + 0.4 * fill.value }],
  }));

  const handle = () => {
    successHaptic();
    setConfirmed(true);
    fill.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
    celebrate({ completesSeason });
    void checkStaysFilled(onMark).then((filled) => {
      if (filled) return;
      fill.value = 0;
      setConfirmed(false);
    });
  };

  return (
    // The bounce wraps the check, which clips only its own fill: the spray is drawn above the
    // whole app.
    <Animated.View style={bounceStyle}>
      <Pressable
        ref={anchorRef}
        onPress={handle}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.check,
          { borderColor: colors.border, opacity: pressed ? 0.5 : 1 },
        ]}
      >
        <Ionicons name="checkmark" size={18} color={colors.textMeta} />
        {confirmed ? (
          <Animated.View style={[styles.fill, { backgroundColor: colors.accent }, fillStyle]}>
            <Ionicons name="checkmark" size={18} color={colors.accentText} />
          </Animated.View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  check: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
