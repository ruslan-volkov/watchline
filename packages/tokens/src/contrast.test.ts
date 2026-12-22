import { type ColorScheme, type ColorTokens, colorTokens, statusColors } from '@watchline/tokens';

const channel = (value: number) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(Number.parseInt(hex.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const wcagContrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

const TEXT_MINIMUM = 4.5;
const CONTROL_BOUNDARY_MINIMUM = 3;

const schemes: ColorScheme[] = ['light', 'dark'];
const backgrounds: (keyof ColorTokens)[] = ['bg', 'surface', 'surfaceAlt'];

describe('the contrast formula', () => {
  it('gives black on white 21:1', () => {
    expect(wcagContrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('gives the old light meta text 2.97:1 on the light background', () => {
    expect(wcagContrast('#9A9187', '#FBFAF8')).toBeCloseTo(2.97, 2);
  });
});

describe.each(schemes)('the %s colour tokens', (scheme) => {
  const colors = colorTokens[scheme];

  describe.each(['textMeta', 'danger'] as const)('%s, used for text', (token) => {
    it.each(backgrounds)(`reaches ${TEXT_MINIMUM}:1 on %s`, (background) => {
      expect(wcagContrast(colors[token], colors[background])).toBeGreaterThanOrEqual(TEXT_MINIMUM);
    });
  });

  it.each(['bg', 'surface'] as const)(
    `success text reaches ${TEXT_MINIMUM}:1 on %s`,
    (background) => {
      expect(wcagContrast(colors.success, colors[background])).toBeGreaterThanOrEqual(TEXT_MINIMUM);
    },
  );

  it.each(['bg', 'surface'] as const)(
    `a form control's boundary reaches ${CONTROL_BOUNDARY_MINIMUM}:1 on %s`,
    (background) => {
      expect(wcagContrast(colors.controlBorder, colors[background])).toBeGreaterThanOrEqual(
        CONTROL_BOUNDARY_MINIMUM,
      );
    },
  );

  it.each(Object.entries(statusColors[scheme]))(
    `the %s status pill's text reaches ${TEXT_MINIMUM}:1 on the pill`,
    (_status, { bg, fg }) => {
      expect(wcagContrast(fg, bg)).toBeGreaterThanOrEqual(TEXT_MINIMUM);
    },
  );
});
