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

const systemDark = '@media (prefers-color-scheme: dark)';
const darkUnlessLightChosen = ':root:not(.light)';
const darkChosen = ':root.dark';

export const darkVariant = [`${systemDark} { ${darkUnlessLightChosen} & }`, `${darkChosen} &`];

export const colorSchemeStyles = {
  ':root': { colorScheme: 'light', ...colorSchemeVariables('light') },
  [systemDark]: {
    [darkUnlessLightChosen]: { colorScheme: 'dark', ...colorSchemeVariables('dark') },
  },
  [darkChosen]: { colorScheme: 'dark', ...colorSchemeVariables('dark') },
};
