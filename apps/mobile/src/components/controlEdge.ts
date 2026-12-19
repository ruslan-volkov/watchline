import type { ColorTokens } from '@watchline/tokens';

export function controlEdge(colors: ColorTokens) {
  return { borderWidth: 1, borderColor: colors.controlBorder };
}
