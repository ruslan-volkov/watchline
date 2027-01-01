import {
  type ColorScheme,
  type StatusKey,
  spacingByDensity,
  type WebColorTokens,
  type WebStatusColor,
  webColorTokens,
  webStatusColors,
} from '@watchline/tokens';

const spacing = spacingByDensity.comfortable;

const px = (value: number) => `${value}px`;

const colorNames = Object.keys(webColorTokens.light) as (keyof WebColorTokens)[];
const statusKeys = Object.keys(webStatusColors.light) as StatusKey[];
const statusParts = Object.keys(webStatusColors.light.watching) as (keyof WebStatusColor)[];

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const variable = (name: string) => `--color-${name}`;
const statusVariable = (status: StatusKey, part: keyof WebStatusColor) =>
  variable(`status-${status}-${part}`);

export const tailwindTheme = {
  colors: {
    ...Object.fromEntries(colorNames.map((name) => [kebab(name), `var(${variable(kebab(name))})`])),
    status: Object.fromEntries(
      statusKeys.map((status) => [
        status,
        Object.fromEntries(
          statusParts.map((part) => [part, `var(${statusVariable(status, part)})`]),
        ),
      ]),
    ),
  },
  spacing: {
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
    ...Object.fromEntries(
      colorNames.map((name) => [variable(kebab(name)), webColorTokens[scheme][name]]),
    ),
    ...Object.fromEntries(
      statusKeys.flatMap((status) =>
        statusParts.map((part) => [
          statusVariable(status, part),
          webStatusColors[scheme][status][part],
        ]),
      ),
    ),
  };
}

const systemDark = '@media (prefers-color-scheme: dark)';
const darkUnlessLightChosen = ':root:not(.light)';
const darkChosen = ':root.dark';

const night = '.night';
const deeperNight = {
  [variable('background')]: webColorTokens.dark.card,
  [variable('card')]: webColorTokens.dark.background,
};

export const colorSchemeStyles = {
  ':root': { colorScheme: 'light', ...colorSchemeVariables('light') },
  [night]: { colorScheme: 'dark', ...colorSchemeVariables('dark') },
  [systemDark]: {
    [darkUnlessLightChosen]: { colorScheme: 'dark', ...colorSchemeVariables('dark') },
    [`${darkUnlessLightChosen} ${night}`]: deeperNight,
  },
  [darkChosen]: { colorScheme: 'dark', ...colorSchemeVariables('dark') },
  [`${darkChosen} ${night}`]: deeperNight,
};
