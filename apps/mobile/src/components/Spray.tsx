import { createContext, useContext, useRef } from 'react';
import { type HostInstance, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useConfettiFrom } from '@/components/Confetti';
import {
  markCelebration,
  SPRAY_DOTS,
  SPRAY_MS,
  sprayDot,
  sprayDotColor,
} from '@/components/sprayMotion';
import { useTheme } from '@/contexts/ThemeContext';

/** Starts the spray at a point on screen (window coordinates). */
type SprayAt = (x: number, y: number) => void;

// Without a provider (a screen rendered on its own), a Mark just doesn't spray.
const SprayContext = createContext<SprayAt>(() => {});

const DOTS = Array.from({ length: SPRAY_DOTS }, (_, index) => index);

/** Mounts the spray's dots once, above the whole app and passing touches through, so the dots
 *  fly past the edges of the card or carousel holding the button instead of being clipped by
 *  it. A tap only writes shared values: nothing renders or mounts while the Mark is sent. */
export function SprayProvider({ children }: { children: React.ReactNode }) {
  // Rests at 1, where every dot is faded out.
  const progress = useSharedValue(1);
  const originX = useSharedValue(0);
  const originY = useSharedValue(0);

  const sprayAt: SprayAt = (x, y) => {
    originX.value = x;
    originY.value = y;
    progress.value = 0;
    progress.value = withTiming(1, { duration: SPRAY_MS, easing: Easing.out(Easing.cubic) });
  };

  return (
    <SprayContext.Provider value={sprayAt}>
      {children}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {DOTS.map((index) => (
          <SprayDot
            key={index}
            index={index}
            progress={progress}
            originX={originX}
            originY={originY}
          />
        ))}
      </View>
    </SprayContext.Provider>
  );
}

function SprayDot({
  index,
  progress,
  originX,
  originY,
}: {
  index: number;
  progress: SharedValue<number>;
  originX: SharedValue<number>;
  originY: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const dot = sprayDot(index, progress.value);
    return {
      opacity: dot.opacity,
      transform: [
        { translateX: originX.value + dot.x },
        { translateY: originY.value + dot.y },
        { scale: dot.scale },
      ],
    };
  });
  return (
    <Animated.View style={[styles.dot, { backgroundColor: colors[sprayDotColor(index)] }, style]} />
  );
}

/** The celebration a quick-mark button plays when tapped: it bounces (1 → 1.15, springing back)
 *  and the spray flies out from its centre, or the Season confetti instead when
 *  `celebrate({ completesSeason: true })`. Put `anchorRef` on the button, `bounceStyle` on an
 *  `Animated.View` round it, and call `celebrate()` on tap, before the Mark is sent. With Reduce
 *  Motion on, it plays nothing. */
export function useMarkCelebration() {
  const sprayAt = useContext(SprayContext);
  const confettiFrom = useConfettiFrom();
  const reduceMotion = useReducedMotion();
  const anchorRef = useRef<HostInstance>(null);
  const scale = useSharedValue(1);
  const bounceStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const celebrate = ({ completesSeason = false }: { completesSeason?: boolean } = {}) => {
    const plays = markCelebration({ reduceMotion, completesSeason });
    if (plays.bounce) {
      scale.value = withSequence(
        withTiming(1.15, { duration: 110 }),
        withSpring(1, { damping: 8, stiffness: 260 }),
      );
    }
    if (plays.spray) {
      anchorRef.current?.measureInWindow((x, y, width, height) =>
        sprayAt(x + width / 2, y + height / 2),
      );
    }
    if (plays.confetti) confettiFrom(anchorRef.current);
  };

  return { anchorRef, bounceStyle, celebrate };
}

const DOT = 7;

const styles = StyleSheet.create({
  // Centred on the origin, so the transform moves its centre.
  dot: {
    position: 'absolute',
    left: -DOT / 2,
    top: -DOT / 2,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
});
