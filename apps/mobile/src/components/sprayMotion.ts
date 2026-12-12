export const SPRAY_DOTS = 8;

export const SPRAY_MS = 520;

const START_PX = 18;
const END_PX = 48;
const END_SCALE = 0.3;

export interface SprayDotFrame {
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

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

export function sprayDotColor(index: number): 'accent' | 'accentInk' {
  return index % 2 === 0 ? 'accent' : 'accentInk';
}

export function markCelebration({
  reduceMotion,
  completesSeason = false,
}: {
  reduceMotion: boolean;
  completesSeason?: boolean;
}): { bounce: boolean; spray: boolean; confetti: boolean } {
  const plays = !reduceMotion;
  return { bounce: plays, spray: plays && !completesSeason, confetti: plays && completesSeason };
}
