import {
  type ColorScheme,
  type ColorTokens,
  colorTokens,
  type StatusKey,
  spacingByDensity,
  statusColors,
} from '@watchline/tokens';

/** The web has one rhythm: it ignores the phone's density preference. */
const spacing = spacingByDensity.comfortable;

const px = (value: number) => `${value}px`;

const colorNames = Object.keys(colorTokens.light) as (keyof ColorTokens)[];
const statusKeys = Object.keys(statusColors.light) as StatusKey[];

const variable = (name: string) => `--color-${name}`;
const statusVariable = (status: StatusKey, part: 'bg' | 'fg') =>
  variable(`status-${status}-${part}`);

/** The theme Tailwind extends its own with. Colours point at CSS variables, so one class
 *  reads right in both colour schemes. */
export const tailwindTheme = {
  colors: {
    ...Object.fromEntries(colorNames.map((name) => [name, `var(${variable(name)})`])),
    status: Object.fromEntries(
      statusKeys.map((status) => [
        status,
        {
          bg: `var(${statusVariable(status, 'bg')})`,
          fg: `var(${statusVariable(status, 'fg')})`,
        },
      ]),
    ),
  },
  spacing: {
    xs: px(spacing.xs),
    sm: px(spacing.sm),
    md: px(spacing.md),
    lg: px(spacing.lg),
    xl: px(spacing.xl),
    rowGap: px(spacing.rowGap),
    cardPadding: px(spacing.cardPadding),
    screenPadding: px(spacing.screenPadding),
  },
  borderRadius: {
    DEFAULT: px(spacing.radius),
    poster: px(spacing.posterRadius),
  },
};

/** The value of every colour variable in one colour scheme. */
export function colorSchemeVariables(scheme: ColorScheme): Record<string, string> {
  return {
    ...Object.fromEntries(colorNames.map((name) => [variable(name), colorTokens[scheme][name]])),
    ...Object.fromEntries(
      statusKeys.flatMap((status) => [
        [statusVariable(status, 'bg'), statusColors[scheme][status].bg],
        [statusVariable(status, 'fg'), statusColors[scheme][status].fg],
      ]),
    ),
  };
}

/** The page's colours: light, dark when the system is dark, and a choice the User made
 *  (`light` or `dark` on the root element) over the system's. */
export const colorSchemeStyles = {
  ':root': { colorScheme: 'light', ...colorSchemeVariables('light') },
  '@media (prefers-color-scheme: dark)': {
    ':root:not(.light)': { colorScheme: 'dark', ...colorSchemeVariables('dark') },
  },
  ':root.dark': { colorScheme: 'dark', ...colorSchemeVariables('dark') },
};
