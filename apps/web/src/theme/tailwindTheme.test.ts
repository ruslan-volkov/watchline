import { colorSchemeVariables, tailwindTheme } from './tailwindTheme';

describe('the Tailwind theme, read from @watchline/tokens', () => {
  it('turns the unitless spacing into pixels', () => {
    expect(tailwindTheme.spacing).toMatchObject({
      xs: '4px',
      sm: '8px',
      md: '12px',
      lg: '20px',
      xl: '28px',
      rowGap: '16px',
      cardPadding: '16px',
      screenPadding: '20px',
    });
  });

  it('turns the radii into pixels', () => {
    expect(tailwindTheme.borderRadius).toEqual({ DEFAULT: '16px', poster: '12px' });
  });

  it('names each colour after its token, resolved by the colour scheme', () => {
    expect(tailwindTheme.colors).toMatchObject({
      bg: 'var(--color-bg)',
      textPrimary: 'var(--color-textPrimary)',
      accent: 'var(--color-accent)',
      status: { watching: { bg: 'var(--color-status-watching-bg)' } },
    });
  });

  it('gives every colour its light value', () => {
    expect(colorSchemeVariables('light')).toMatchObject({
      '--color-bg': '#FBFAF8',
      '--color-textPrimary': '#1F1B16',
      '--color-accentInk': '#8A6A00',
      '--color-status-watching-bg': '#DDF0E6',
      '--color-status-watching-fg': '#2D774E',
      '--color-controlBorder': '#A58E6D',
    });
  });

  it('gives every colour its dark value', () => {
    expect(colorSchemeVariables('dark')).toMatchObject({
      '--color-bg': '#141210',
      '--color-textPrimary': '#F5F1EB',
      '--color-accentInk': '#F5C518',
      '--color-status-watching-bg': '#1F3A2C',
      '--color-status-watching-fg': '#7FD1A0',
      '--color-controlBorder': '#70655A',
    });
  });

  it('defines every colour the theme names, in both schemes', () => {
    const named = JSON.stringify(tailwindTheme.colors).match(/--color-[\w-]+/g) ?? [];

    for (const scheme of ['light', 'dark'] as const) {
      expect(Object.keys(colorSchemeVariables(scheme)).sort()).toEqual([...named].sort());
    }
  });
});
