export const CONFETTI_PIECES = 14;

export const CONFETTI_MS = 1500;

const SECONDS = CONFETTI_MS / 1000;
const GRAVITY_PX_PER_S2 = 900;
const MAX_SIDEWAYS_PX_PER_S = 150;
const MIN_UP_PX_PER_S = 200;
const MAX_UP_PX_PER_S = 440;
const MAX_SPIN_DEG_PER_S = 400;
const FADE_FROM = 0.75;

export interface ConfettiThrow {
  vx: number;
  vy: number;
  spin: number;
}

export interface ConfettiFrame {
  x: number;
  y: number;
  rotate: number;
  opacity: number;
}

export function confettiThrow(random: () => number): ConfettiThrow {
  return {
    vx: (random() * 2 - 1) * MAX_SIDEWAYS_PX_PER_S,
    vy: -(MIN_UP_PX_PER_S + random() * (MAX_UP_PX_PER_S - MIN_UP_PX_PER_S)),
    spin: (random() * 2 - 1) * MAX_SPIN_DEG_PER_S,
  };
}

export function confettiFrame(thrown: ConfettiThrow, t: number): ConfettiFrame {
  'worklet';
  const s = t * SECONDS;
  return {
    x: thrown.vx * s,
    y: thrown.vy * s + 0.5 * GRAVITY_PX_PER_S2 * s * s,
    rotate: thrown.spin * s,
    opacity: t === 0 || t === 1 ? 0 : t < FADE_FROM ? 1 : (1 - t) / (1 - FADE_FROM),
  };
}

export function confettiColor(index: number): 'accent' | 'accentInk' | 'textPrimary' {
  return (['accent', 'accentInk', 'textPrimary'] as const)[index % 3];
}
