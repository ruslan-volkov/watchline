import { markCelebration, SPRAY_DOTS, sprayDot, sprayDotColor } from '@/components/sprayMotion';

describe('sprayDot', () => {
  it('starts 18 px out from the check’s centre, at full size and opacity', () => {
    // Dot 0 points right, dot 2 straight down (a quarter turn of 8).
    expect(sprayDot(0, 0)).toEqual({ x: 18, y: 0, scale: 1, opacity: 1 });
    const down = sprayDot(2, 0);
    expect(down.x).toBeCloseTo(0);
    expect(down.y).toBeCloseTo(18);
  });

  it('ends 48 px out, shrunk and faded out', () => {
    const left = sprayDot(4, 1);
    expect(left.x).toBeCloseTo(-48);
    expect(left.y).toBeCloseTo(0);
    expect(left.scale).toBeCloseTo(0.3);
    expect(left.opacity).toBe(0);
  });

  it('shrinks and fades as it flies out', () => {
    const half = sprayDot(0, 0.5);
    expect(half.x).toBeCloseTo(33);
    expect(half.scale).toBeLessThan(1);
    expect(half.scale).toBeGreaterThan(0.3);
    expect(half.opacity).toBeLessThan(1);
    expect(half.opacity).toBeGreaterThan(0);
  });

  it('spreads 8 dots evenly round the check', () => {
    expect(SPRAY_DOTS).toBe(8);
    const up = sprayDot(6, 0);
    expect(up.x).toBeCloseTo(0);
    expect(up.y).toBeCloseTo(-18);
    const diagonal = sprayDot(1, 0);
    expect(diagonal.x).toBeCloseTo(18 / Math.SQRT2);
    expect(diagonal.y).toBeCloseTo(18 / Math.SQRT2);
  });
});

describe('sprayDotColor', () => {
  it('alternates the brand yellow and its ink', () => {
    expect([0, 1, 2, 3].map(sprayDotColor)).toEqual(['accent', 'accentInk', 'accent', 'accentInk']);
  });
});

describe('markCelebration', () => {
  it('bounces the check and sprays dots on a Mark', () => {
    expect(markCelebration({ reduceMotion: false })).toEqual({
      bounce: true,
      spray: true,
      confetti: false,
    });
  });

  it('throws the confetti instead of the spray when the Mark completes a Season, and still bounces', () => {
    expect(markCelebration({ reduceMotion: false, completesSeason: true })).toEqual({
      bounce: true,
      spray: false,
      confetti: true,
    });
  });

  it('plays nothing with Reduce Motion on', () => {
    const nothing = { bounce: false, spray: false, confetti: false };
    expect(markCelebration({ reduceMotion: true })).toEqual(nothing);
    expect(markCelebration({ reduceMotion: true, completesSeason: true })).toEqual(nothing);
  });
});
