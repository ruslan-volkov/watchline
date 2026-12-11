import {
  CONFETTI_MS,
  CONFETTI_PIECES,
  confettiColor,
  confettiFrame,
  confettiThrow,
} from '@/components/confettiMotion';

const piece = { vx: 100, vy: -300, spin: 200 };

describe('confettiFrame', () => {
  it('is hidden at rest, before the clock starts and once it ends', () => {
    expect(confettiFrame(piece, 0).opacity).toBe(0);
    expect(confettiFrame(piece, 1).opacity).toBe(0);
  });

  it('flies out, falls under gravity and spins, 1.5 s over the clock', () => {
    // Halfway is 0.75 s: x = 100 × 0.75, y = −300 × 0.75 + ½ × 900 × 0.75², 200 °/s × 0.75.
    expect(confettiFrame(piece, 0.5)).toEqual({ x: 75, y: 28.125, rotate: 150, opacity: 1 });
    expect(CONFETTI_MS).toBe(1500);
  });

  it('fades over the last quarter', () => {
    expect(confettiFrame(piece, 0.7).opacity).toBe(1);
    expect(confettiFrame(piece, 0.875).opacity).toBeCloseTo(0.5);
  });
});

describe('confettiThrow', () => {
  it('throws sideways up to 150 px/s, upward from 200 to 440 px/s, spinning up to 400 °/s', () => {
    expect(confettiThrow(() => 0)).toEqual({ vx: -150, vy: -200, spin: -400 });
    expect(confettiThrow(() => 1)).toEqual({ vx: 150, vy: -440, spin: 400 });
    expect(confettiThrow(() => 0.5)).toEqual({ vx: 0, vy: -320, spin: 0 });
  });
});

describe('confettiColor', () => {
  it('cycles the brand yellow, its ink and the text colour over 14 pieces', () => {
    expect(CONFETTI_PIECES).toBe(14);
    expect([0, 1, 2, 3].map(confettiColor)).toEqual([
      'accent',
      'accentInk',
      'textPrimary',
      'accent',
    ]);
  });
});
