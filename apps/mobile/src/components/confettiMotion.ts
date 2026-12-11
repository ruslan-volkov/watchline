/** The Season confetti: small rectangles thrown from the tapped control when a Mark makes a
 *  numbered Season fully Marked. They fly out, fall under gravity and spin, fading over the
 *  last quarter. This file is the physics; `Confetti.tsx` animates it. */

/** How many pieces are thrown. */
export const CONFETTI_PIECES = 14;

/** How long the confetti lasts, in milliseconds: the clock runs 0 → 1 over it, linearly. */
export const CONFETTI_MS = 1500;

const SECONDS = CONFETTI_MS / 1000;
const GRAVITY = 900; // px/s²
const MAX_VX = 150; // px/s, either way
const MIN_UP = 200; // px/s
const MAX_UP = 440; // px/s
const MAX_SPIN = 400; // °/s, either way
const FADE_FROM = 0.75;

/** How one piece is thrown: its speeds, in px/s (y down) and °/s. */
export interface ConfettiThrow {
  vx: number;
  vy: number;
  spin: number;
}

export interface ConfettiFrame {
  /** Offset from the tapped control's centre, in px. */
  x: number;
  y: number;
  /** In degrees. */
  rotate: number;
  opacity: number;
}

/** A piece's throw, from `random` (0 → 1, like `Math.random`). */
export function confettiThrow(random: () => number): ConfettiThrow {
  return {
    vx: (random() * 2 - 1) * MAX_VX,
    vy: -(MIN_UP + random() * (MAX_UP - MIN_UP)),
    spin: (random() * 2 - 1) * MAX_SPIN,
  };
}

/** Where a piece thrown `thrown` is at `t` (0 → 1) on the clock. At 0 and at 1 it is hidden,
 *  which is also how the confetti rests between Marks. */
export function confettiFrame(thrown: ConfettiThrow, t: number): ConfettiFrame {
  'worklet';
  const s = t * SECONDS;
  return {
    x: thrown.vx * s,
    y: thrown.vy * s + 0.5 * GRAVITY * s * s,
    rotate: thrown.spin * s,
    opacity: t === 0 || t === 1 ? 0 : t < FADE_FROM ? 1 : (1 - t) / (1 - FADE_FROM),
  };
}

/** The theme colour of piece `index`: the brand yellow, its ink and the text colour, in turn. */
export function confettiColor(index: number): 'accent' | 'accentInk' | 'textPrimary' {
  return (['accent', 'accentInk', 'textPrimary'] as const)[index % 3];
}
