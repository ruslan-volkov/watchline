/** The spray: the small celebration a quick-mark button plays when it Marks. Dots fly out
 *  from the button's centre while the button bounces. This file is the drawing's geometry and
 *  the choice of what plays; `Spray.tsx` animates it. */

/** How many dots fly out, evenly spread round the button. */
export const SPRAY_DOTS = 8;

/** How long the dots take to fly out, in milliseconds. */
export const SPRAY_MS = 520;

const START_PX = 18;
const END_PX = 48;
const END_SCALE = 0.3;

export interface SprayDotFrame {
  /** Offset from the button's centre, in px. */
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

/** Where dot `index` is, `progress` (0 → 1, already eased) through the spray. At 1 the dot is
 *  fully faded, which is also how the spray rests between taps. */
export function sprayDot(index: number, progress: number): SprayDotFrame {
  'worklet';
  const angle = (index / SPRAY_DOTS) * Math.PI * 2;
  const distance = START_PX + (END_PX - START_PX) * progress;
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    scale: 1 - (1 - END_SCALE) * progress,
    opacity: 1 - progress * progress,
  };
}

/** The theme colour of dot `index`: the brand yellow and its ink, alternating. */
export function sprayDotColor(index: number): 'accent' | 'accentInk' {
  return index % 2 === 0 ? 'accent' : 'accentInk';
}

/** What a Mark from a quick-mark button plays. `spray: false` skips the dots for this one tap
 *  (a Mark that has a bigger celebration of its own); the button still bounces. Reduce Motion
 *  turns both off: only the fill and the haptic remain. */
export function markCelebration({
  reduceMotion,
  spray = true,
}: {
  reduceMotion: boolean;
  spray?: boolean;
}): { bounce: boolean; spray: boolean } {
  return { bounce: !reduceMotion, spray: !reduceMotion && spray };
}
