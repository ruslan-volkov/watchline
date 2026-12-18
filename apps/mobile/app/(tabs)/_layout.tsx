import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router';
import { type ColorValue, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/contexts/ThemeContext';
import {
  FLOATING_TAB_BAR_HEIGHT,
  FLOATING_TAB_BAR_MARGIN,
  floatingTabBarBackground,
  tabBarBottomOffset,
} from '@/theme/layout';
import { useRecommendations } from '@watchline/client';

type IconName = keyof typeof Ionicons.glyphMap;

function iconColor(color: ColorValue): string | undefined {
  return typeof color === 'string' ? color : undefined;
}

function tabIcon(active: IconName, inactive: IconName) {
  return ({ focused, color }: { focused: boolean; color: ColorValue }) => (
    <Ionicons name={focused ? active : inactive} size={24} color={iconColor(color)} />
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { unseenCount } = useRecommendations();
  const radius = FLOATING_TAB_BAR_HEIGHT / 2;
  const dark = scheme === 'dark';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentInk,
        tabBarInactiveTintColor: colors.textMeta,
        tabBarShowLabel: false,
        tabBarBackground: () => (
          <View style={[styles.blurWrap, { borderRadius: radius }]}>
            <BlurView
              intensity={dark ? 40 : 60}
              tint={dark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: dark ? 'rgba(28,25,23,0.45)' : 'rgba(255,255,255,0.55)' },
              ]}
            />
          </View>
        ),
        tabBarStyle: {
          position: 'absolute',
          // RN's default tab bar pins start:0/end:0, which override left/right
          // (start/end win in Yoga). marginHorizontal insets it regardless.
          marginHorizontal: FLOATING_TAB_BAR_MARGIN,
          bottom: tabBarBottomOffset(insets.bottom),
          height: FLOATING_TAB_BAR_HEIGHT,
          borderRadius: radius,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          // Cancel the home-indicator padding RN adds inside the bar — the pill is
          // already lifted above it, so icons must center in the full height.
          paddingTop: 0,
          paddingBottom: 0,
          elevation: 16,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: dark ? 0.4 : 0.14,
          shadowRadius: 16,
        },
        tabBarItemStyle: { height: FLOATING_TAB_BAR_HEIGHT },
        // The item button hardcodes justifyContent: 'flex-start', pinning the icon
        // to the top. Auto vertical margins on the icon wrapper (the one element
        // that receives tabBarIconStyle) absorb the free space equally = centered.
        tabBarIconStyle: { marginTop: 'auto', marginBottom: 'auto' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarButtonTestID: 'tabs-home',
          tabBarIcon: tabIcon('home', 'home-outline'),
        }}
      />
      <Tabs.Screen
        name="watchlist"
        options={{
          title: t('tabs.watchlist'),
          tabBarButtonTestID: 'tabs-watchlist',
          tabBarIcon: tabIcon('bookmark', 'bookmark-outline'),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: t('tabs.library'),
          tabBarButtonTestID: 'tabs-library',
          tabBarIcon: tabIcon('grid', 'grid-outline'),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarButtonTestID: 'tabs-profile',
          tabBarIcon: tabIcon('person', 'person-outline'),
          tabBarBadge: unseenCount > 0 ? unseenCount : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.accentText },
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  blurWrap: floatingTabBarBackground,
});
