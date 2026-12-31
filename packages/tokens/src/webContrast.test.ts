import {
  type ColorScheme,
  type WebColorTokens,
  webColorTokens,
  webStatusColors,
} from '@watchline/tokens';

import { channels, wcagContrast } from './wcagContrast';

const tint = (color: string, opacity: number, ground: string) => {
  const top = channels(color);
  const bottom = channels(ground);
  return `#${top
    .map((value, i) => Math.round(value * opacity + bottom[i] * (1 - opacity)))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
};

const TEXT_MINIMUM = 4.5;
const GRAPHIC_MINIMUM = 3;

type Name = keyof WebColorTokens;

const schemes: ColorScheme[] = ['light', 'dark'];
const grounds: Name[] = ['background', 'card'];

const textPairs: [Name, Name][] = [
  ['foreground', 'background'],
  ['foreground', 'muted'],
  ['foreground', 'accent'],
  ['cardForeground', 'card'],
  ['popoverForeground', 'popover'],
  ['primaryForeground', 'primary'],
  ['secondaryForeground', 'secondary'],
  ['mutedForeground', 'background'],
  ['mutedForeground', 'card'],
  ['mutedForeground', 'muted'],
  ['accentForeground', 'accent'],
  ['destructive', 'background'],
  ['destructive', 'card'],
  ['link', 'background'],
  ['link', 'card'],
  ['success', 'background'],
  ['success', 'card'],
  ['aubergineDeep', 'raspberry'],
];

const graphicPairs: [Name, Name][] = [
  ['input', 'background'],
  ['input', 'card'],
  ['input', 'muted'],
  ['ring', 'background'],
  ['ring', 'card'],
  ['ring', 'muted'],
  ['primaryEdge', 'background'],
  ['primaryEdge', 'card'],
  ['star', 'background'],
  ['star', 'card'],
  ['starEmpty', 'background'],
  ['starEmpty', 'card'],
  ['fadeOut', 'background'],
  ['fadeOut', 'card'],
  ['fadeOut', 'muted'],
  ['fadeIn', 'background'],
  ['fadeIn', 'card'],
  ['fadeIn', 'muted'],
];

const destructiveTints: Record<ColorScheme, number[]> = { light: [0.1, 0.2], dark: [0.2, 0.3] };

describe('the contrast formula', () => {
  it('gives the prototype aubergine on yellow 10.3:1', () => {
    expect(wcagContrast('#2B1433', '#F5C518')).toBeCloseTo(10.3, 1);
  });

  it('lays a tint over its ground', () => {
    expect(tint('#FFFFFF', 0.5, '#000000')).toBe('#808080');
  });
});

describe.each(schemes)("the web's %s colours", (scheme) => {
  const colors = webColorTokens[scheme];

  it.each(textPairs)(`%s text reaches ${TEXT_MINIMUM}:1 on %s`, (text, ground) => {
    expect(wcagContrast(colors[text], colors[ground])).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });

  it.each(graphicPairs)(`%s reaches ${GRAPHIC_MINIMUM}:1 on %s`, (graphic, ground) => {
    expect(wcagContrast(colors[graphic], colors[ground])).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
  });

  describe.each(grounds)("shadcn/ui's red button on %s", (ground) => {
    it.each(destructiveTints[scheme])(
      `keeps its text at ${TEXT_MINIMUM}:1 on a %s tint of itself`,
      (opacity) => {
        const fill = tint(colors.destructive, opacity, colors[ground]);
        expect(wcagContrast(colors.destructive, fill)).toBeGreaterThanOrEqual(TEXT_MINIMUM);
      },
    );
  });

  describe.each(Object.entries(webStatusColors[scheme]))('the %s Status', (_status, color) => {
    it(`has its text at ${TEXT_MINIMUM}:1 on its fill`, () => {
      expect(wcagContrast(color.fg, color.bg)).toBeGreaterThanOrEqual(TEXT_MINIMUM);
    });

    it.each(grounds)(`has its edge at ${GRAPHIC_MINIMUM}:1 on %s`, (ground) => {
      expect(wcagContrast(color.edge, colors[ground])).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
    });
  });
});
