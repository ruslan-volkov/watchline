import { createContext, useContext, useState } from 'react';
import { type HostInstance, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import {
  CONFETTI_MS,
  CONFETTI_PIECES,
  type ConfettiThrow,
  confettiColor,
  confettiFrame,
  confettiThrow,
} from '@/components/confettiMotion';
import { useTheme } from '@/contexts/ThemeContext';

/** Throws the confetti from a point on screen (window coordinates). */
type ConfettiAt = (x: number, y: number) => void;

// Without a provider (a screen rendered on its own), a completed Season just throws nothing.
const ConfettiContext = createContext<ConfettiAt>(() => {});

/** Mounts the confetti's pieces once, above the whole app and passing touches through. One
 *  clock drives every piece, so a tap only writes shared values (the origin and the clock):
 *  nothing renders or mounts while the Mark is sent. */
export function ConfettiProvider({ children }: { children: React.ReactNode }) {
  // Rests at 0, where every piece is hidden.
  const clock = useSharedValue(0);
  const originX = useSharedValue(0);
  const originY = useSharedValue(0);
  const [pieces] = useState(() =>
    Array.from({ length: CONFETTI_PIECES }, () => confettiThrow(Math.random)),
  );

  const confettiAt: ConfettiAt = (x, y) => {
    originX.value = x;
    originY.value = y;
    clock.value = 0;
    clock.value = withTiming(1, { duration: CONFETTI_MS, easing: Easing.linear });
  };

  return (
    <ConfettiContext.Provider value={confettiAt}>
      {children}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {pieces.map((thrown, index) => (
          <ConfettiPiece
            // biome-ignore lint/suspicious/noArrayIndexKey: the pieces are fixed for the app's life.
            key={index}
            index={index}
            thrown={thrown}
            clock={clock}
            originX={originX}
            originY={originY}
          />
        ))}
      </View>
    </ConfettiContext.Provider>
  );
}

function ConfettiPiece({
  index,
  thrown,
  clock,
  originX,
  originY,
}: {
  index: number;
  thrown: ConfettiThrow;
  clock: SharedValue<number>;
  originX: SharedValue<number>;
  originY: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const frame = confettiFrame(thrown, clock.value);
    return {
      opacity: frame.opacity,
      transform: [
        { translateX: originX.value + frame.x },
        { translateY: originY.value + frame.y },
        { rotate: `${frame.rotate}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[styles.piece, { backgroundColor: colors[confettiColor(index)] }, style]}
    />
  );
}

/** Throws the confetti from the centre of `anchor` (the control tapped), measured now. */
export function useConfettiFrom() {
  const confettiAt = useContext(ConfettiContext);
  return (anchor: HostInstance | null) =>
    anchor?.measureInWindow((x, y, width, height) => confettiAt(x + width / 2, y + height / 2));
}

/** The Season confetti for a control on the detail screen: `celebrateSeason(anchor, completes)`
 *  throws it from `anchor` when the Mark about to be sent `completes` a Season. Call it on tap,
 *  before the Mark. With Reduce Motion on, it throws nothing. */
export function useSeasonConfetti() {
  const confettiFrom = useConfettiFrom();
  const reduceMotion = useReducedMotion();
  return (anchor: HostInstance | null, completes: boolean) => {
    if (completes && !reduceMotion) confettiFrom(anchor);
  };
}

const PIECE_W = 6;
const PIECE_H = 10;

const styles = StyleSheet.create({
  // Centred on the origin, so the transform moves (and spins) round its centre.
  piece: {
    position: 'absolute',
    left: -PIECE_W / 2,
    top: -PIECE_H / 2,
    width: PIECE_W,
    height: PIECE_H,
    borderRadius: 1,
  },
});
