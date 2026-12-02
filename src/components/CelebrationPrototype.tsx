/**
 * PROTOTYPE — throwaway, do not ship. Five celebration variants for the round
 * "mark watched" check (AnimatedCheck), switchable from a floating bar mounted at
 * the app root. Answers: what should the celebration look like? Dev builds only.
 */
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { AnimatedCheck } from '@/components/AnimatedCheck';
import { useTheme } from '@/contexts/ThemeContext';

import {
  type Burst,
  burstListeners,
  CELEBRATION_VARIANTS,
  type CelebrationVariant,
  setVariant,
  useCelebrationVariant,
} from '@/components/celebrationPrototypeStore';

// ── Effects ───────────────────────────────────────────────────────────────
function useProgress(duration: number) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, { duration, easing: Easing.out(Easing.cubic) });
  }, [p, duration]);
  return p;
}

function SprayDot({ p, i, color }: { p: SharedValue<number>; i: number; color: string }) {
  const angle = (i / 8) * Math.PI * 2;
  const style = useAnimatedStyle(() => {
    const d = 18 + p.value * 30;
    return {
      opacity: 1 - p.value * p.value,
      transform: [
        { translateX: Math.cos(angle) * d },
        { translateY: Math.sin(angle) * d },
        { scale: 1 - p.value * 0.7 },
      ],
    };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

function Spray() {
  const { colors } = useTheme();
  const p = useProgress(520);
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <SprayDot key={i} p={p} i={i} color={i % 2 ? colors.accentInk : colors.accent} />
      ))}
    </>
  );
}

const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  vx: (Math.random() - 0.5) * 320,
  vy: -180 - Math.random() * 260,
  spin: (Math.random() - 0.5) * 900,
  i,
}));

function ConfettiPiece({
  t,
  vx,
  vy,
  spin,
  color,
}: {
  t: SharedValue<number>;
  vx: number;
  vy: number;
  spin: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const s = t.value * 1.6; // seconds
    return {
      opacity: t.value < 0.75 ? 1 : (1 - t.value) * 4,
      transform: [
        { translateX: vx * s },
        { translateY: vy * s + 0.5 * 900 * s * s },
        { rotate: `${spin * s}deg` },
      ],
    };
  });
  return <Animated.View style={[styles.confetti, { backgroundColor: color }, style]} />;
}

function Confetti() {
  const { colors } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: 1600, easing: Easing.linear });
  }, [t]);
  const palette = [colors.accent, colors.accentInk, colors.textPrimary];
  return (
    <>
      {CONFETTI.map((c) => (
        <ConfettiPiece key={c.i} t={t} vx={c.vx} vy={c.vy} spin={c.spin} color={palette[c.i % 3]} />
      ))}
    </>
  );
}

function Ring({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: 560, easing: Easing.out(Easing.quad) }));
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value === 0 ? 0 : 0.9 * (1 - p.value),
    transform: [{ scale: 1 + p.value * 1.4 }],
  }));
  return <Animated.View style={[styles.ring, { borderColor: colors.accent }, style]} />;
}

function Ripple() {
  return (
    <>
      <Ring delay={0} />
      <Ring delay={130} />
    </>
  );
}

function Star({ p, i, color }: { p: SharedValue<number>; i: number; color: string }) {
  // Fan of 5 over the top half: -150° .. -30°.
  const angle = ((-150 + i * 30) * Math.PI) / 180;
  const style = useAnimatedStyle(() => {
    const d = 14 + p.value * 26;
    const pop = p.value < 0.35 ? p.value / 0.35 : 1 - (p.value - 0.35) * 0.6;
    return {
      opacity: p.value < 0.7 ? 1 : (1 - p.value) / 0.3,
      transform: [
        { translateX: Math.cos(angle) * d },
        { translateY: Math.sin(angle) * d },
        { scale: pop },
        { rotate: `${p.value * 120}deg` },
      ],
    };
  });
  return (
    <Animated.View style={[styles.star, style]}>
      <Ionicons name="star" size={11} color={color} />
    </Animated.View>
  );
}

function Stars() {
  const { colors } = useTheme();
  const p = useProgress(700);
  return (
    <>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} p={p} i={i} color={i % 2 ? colors.accentInk : colors.accent} />
      ))}
    </>
  );
}

// Variant F: lighter confetti. 14 pieces mounted once with the host and driven
// by one shared clock, so a tap only writes shared values: no React render, no
// mount, nothing on the JS thread while the episode mutation runs.
const LIGHT_CONFETTI = Array.from({ length: 14 }, (_, i) => ({
  vx: (Math.random() - 0.5) * 300,
  vy: -200 - Math.random() * 240,
  spin: (Math.random() - 0.5) * 800,
  i,
}));

function LightConfettiPiece({
  t,
  ox,
  oy,
  vx,
  vy,
  spin,
  color,
}: {
  t: SharedValue<number>;
  ox: SharedValue<number>;
  oy: SharedValue<number>;
  vx: number;
  vy: number;
  spin: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const s = t.value * 1.5;
    return {
      opacity: t.value === 0 || t.value === 1 ? 0 : t.value < 0.75 ? 1 : (1 - t.value) * 4,
      transform: [
        { translateX: ox.value + vx * s },
        { translateY: oy.value + vy * s + 0.5 * 900 * s * s },
        { rotate: `${spin * s}deg` },
      ],
    };
  });
  return <Animated.View style={[styles.lightConfetti, { backgroundColor: color }, style]} />;
}

function LightConfettiLayer({
  t,
  ox,
  oy,
}: {
  t: SharedValue<number>;
  ox: SharedValue<number>;
  oy: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const palette = [colors.accent, colors.accentInk, colors.textPrimary];
  return (
    <>
      {LIGHT_CONFETTI.map((c) => (
        <LightConfettiPiece
          key={c.i}
          t={t}
          ox={ox}
          oy={oy}
          vx={c.vx}
          vy={c.vy}
          spin={c.spin}
          color={palette[c.i % 3]}
        />
      ))}
    </>
  );
}

const EFFECTS: Record<Exclude<CelebrationVariant, 'C' | 'F'>, () => React.JSX.Element> = {
  A: Spray,
  B: Confetti,
  D: Ripple,
  E: Stars,
};

// ── Host: effect layer + floating switcher with a demo check ──────────────
export function CelebrationPrototypeHost() {
  const { colors } = useTheme();
  const variant = useCelebrationVariant();
  const reduced = useReducedMotion();
  const { height } = useWindowDimensions();
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [demoKey, setDemoKey] = useState(0);
  const lightT = useSharedValue(0);
  const lightX = useSharedValue(0);
  const lightY = useSharedValue(0);

  useEffect(() => {
    const onBurst = (b: Burst) => {
      if (b.variant === 'F') {
        lightX.value = b.x;
        lightY.value = b.y;
        lightT.value = 0;
        lightT.value = withTiming(1, { duration: 1500, easing: Easing.linear });
        return;
      }
      setBursts((xs) => [...xs, b]);
      setTimeout(() => setBursts((xs) => xs.filter((x) => x.id !== b.id)), 1800);
    };
    burstListeners.add(onBurst);
    return () => {
      burstListeners.delete(onBurst);
    };
  }, [lightT, lightX, lightY]);

  const idx = CELEBRATION_VARIANTS.findIndex((v) => v.key === variant);
  const step = (d: number) => {
    const n = CELEBRATION_VARIANTS.length;
    setVariant(CELEBRATION_VARIANTS[(idx + d + n) % n].key);
    setDemoKey((k) => k + 1);
  };

  return (
    <>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LightConfettiLayer t={lightT} ox={lightX} oy={lightY} />
        {bursts.map((b) => {
          if (b.variant === 'C' || b.variant === 'F') return null;
          const Effect = EFFECTS[b.variant];
          return (
            <View key={b.id} style={[styles.origin, { left: b.x, top: b.y }]}>
              <Effect />
            </View>
          );
        })}
      </View>

      <View style={[styles.bar, { top: height * 0.12 }]}>
        <Pressable onPress={() => step(-1)} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </Pressable>
        <View style={styles.barLabel}>
          <Text style={styles.barTitle}>
            {variant} · {CELEBRATION_VARIANTS[idx].name}
          </Text>
          {reduced ? <Text style={styles.barNote}>Réduire les animations : activé</Text> : null}
        </View>
        <View style={[styles.demo, { backgroundColor: colors.surface }]}>
          <AnimatedCheck
            resetKey={`demo-${demoKey}`}
            onMark={() => setTimeout(() => setDemoKey((k) => k + 1), 1400)}
            accessibilityLabel="Démo"
          />
        </View>
        <Pressable onPress={() => step(1)} hitSlop={10}>
          <Ionicons name="chevron-forward" size={22} color="#fff" />
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  origin: {
    position: 'absolute',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  confetti: { position: 'absolute', width: 6, height: 10, borderRadius: 1 },
  lightConfetti: { position: 'absolute', left: -3, top: -5, width: 6, height: 10, borderRadius: 1 },
  ring: { position: 'absolute', width: 32, height: 32, borderRadius: 16, borderWidth: 2 },
  star: { position: 'absolute' },
  bar: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(20,20,20,0.92)',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  barLabel: { alignItems: 'center' },
  barTitle: { color: '#fff', fontWeight: '700', fontSize: 13 },
  barNote: { color: '#F5C518', fontSize: 10, marginTop: 2 },
  demo: { borderRadius: 20, padding: 4 },
});
