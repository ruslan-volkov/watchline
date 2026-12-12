import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const FLOATING_TAB_BAR_HEIGHT = 52;
export const FLOATING_TAB_BAR_MARGIN = 44;

export const floatingTabBarBackground = { ...StyleSheet.absoluteFill, overflow: 'hidden' } as const;

export function tabBarBottomOffset(insetBottom: number): number {
  return Math.max(insetBottom - 10, 6);
}

export function useTabBarClearance(): number {
  const insets = useSafeAreaInsets();
  return tabBarBottomOffset(insets.bottom) + FLOATING_TAB_BAR_HEIGHT + 14;
}
