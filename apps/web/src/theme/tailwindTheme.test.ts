import { spacingByDensity } from '@watchline/tokens';

import { colorSchemeStyles, colorSchemeVariables, tailwindTheme } from './tailwindTheme';

describe('the Tailwind theme, read from @watchline/tokens', () => {
  it('keeps only the spacing Tailwind has no number for, in pixels', () => {
    expect(tailwindTheme.spacing).toEqual({
      rowGap: '16px',
      cardPadding: '16px',
      screenPadding: '20px',
    });
  });

  it("measures the web's steps on Tailwind's 4px numbers, which shadcn/ui sizes itself by", () => {
    const step = 4;
    const { xs, sm, md, lg, xl } = spacingByDensity.comfortable;

    expect([xs, sm, md, lg, xl]).toEqual([1, 2, 3, 5, 7].map((n) => n * step));
  });

  it('turns the radii into pixels', () => {
    expect(tailwindTheme.borderRadius).toEqual({ DEFAULT: '16px', poster: '12px' });
  });

  it("names each colour after the web's token, in shadcn/ui's spelling", () => {
    expect(tailwindTheme.colors).toMatchObject({
      background: 'var(--color-background)',
      'primary-foreground': 'var(--color-primary-foreground)',
      accent: 'var(--color-accent)',
      'fade-out': 'var(--color-fade-out)',
      status: { watching: { bg: 'var(--color-status-watching-bg)' } },
    });
  });

  it('gives every colour its light value: cream, aubergine ink, yellow, a lilac hover tint', () => {
    expect(colorSchemeVariables('light')).toMatchObject({
      '--color-background': '#FBFAF8',
      '--color-foreground': '#2B1433',
      '--color-primary': '#F5C518',
      '--color-accent': '#F2EBF3',
      '--color-ring': '#2B1433',
      '--color-status-watching-bg': '#FEA121',
      '--color-status-watching-edge': '#2B1433',
    });
  });

  it('gives every colour its dark value, on the aubergine ground', () => {
    expect(colorSchemeVariables('dark')).toMatchObject({
      '--color-background': '#2B1433',
      '--color-foreground': '#FBFAF8',
      '--color-primary': '#F5C518',
      '--color-ring': '#F5C518',
      '--color-status-dropped-bg': '#4A2A57',
    });
  });

  it("leaves out the phone's colour names", () => {
    for (const name of ['bg', 'surface', 'textPrimary', 'accentInk']) {
      expect(Object.keys(tailwindTheme.colors)).not.toContain(name);
    }
  });

  it('defines every colour the theme names, in both schemes', () => {
    const named = JSON.stringify(tailwindTheme.colors).match(/--color-[\w-]+/g) ?? [];

    for (const scheme of ['light', 'dark'] as const) {
      expect(Object.keys(colorSchemeVariables(scheme)).sort()).toEqual([...named].sort());
    }
  });

  describe('an aubergine block, the navigation pill', () => {
    const styles = colorSchemeStyles as Record<string, Record<string, unknown>>;
    const systemDark = styles['@media (prefers-color-scheme: dark)'] as Record<
      string,
      Record<string, string>
    >;

    it('takes the dark colours on the light theme', () => {
      expect(styles['.night']).toMatchObject({
        colorScheme: 'dark',
        '--color-background': '#2B1433',
        '--color-foreground': '#FBFAF8',
        '--color-ring': '#F5C518',
      });
    });

    it('sits on the deeper aubergine on the dark theme, chosen or from the computer', () => {
      const deeper = { '--color-background': '#1A0B20', '--color-card': '#2B1433' };

      expect(styles[':root.dark .night']).toEqual(deeper);
      expect(systemDark[':root:not(.light) .night']).toEqual(deeper);
    });
  });
});
