import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { SHARED_NAMESPACE } from '@watchline/i18n';

import { useTheme } from '@/contexts/ThemeContext';

const LOGO = { width: 77, height: 10 };
const NOTICE_LINE = 17;

export function AboutRow({ onOpened }: { onOpened: () => void }) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.about, { borderColor: colors.border }]}>
      <Pressable
        onPress={() => setOpen((wasOpen) => !wasOpen)}
        style={styles.row}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        testID="profile-about"
      >
        <Text style={[styles.title, { color: colors.textSecondary }]}>{t('about.title')}</Text>
        <Ionicons
          name={open ? 'chevron-down' : 'chevron-forward'}
          size={16}
          color={colors.textMeta}
        />
      </Pressable>
      {open ? (
        <View onLayout={onOpened}>
          <Text style={[styles.notice, { color: colors.textMeta }]}>
            <View style={styles.roomForLogo} />
            {t('about.notice')}
          </Text>
          <Pressable
            onPress={() => void Linking.openURL('https://www.themoviedb.org')}
            hitSlop={{ top: 4, bottom: 16, left: 16, right: 4 }}
            style={[styles.link, { top: (NOTICE_LINE * fontScale - LOGO.height) / 2 }]}
            accessibilityRole="link"
            accessibilityLabel={t('about.tmdbSite')}
            testID="profile-about-tmdb"
          >
            <Image
              source={require('../../../assets/tmdb-logo.svg')}
              style={LOGO}
              contentFit="contain"
            />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  about: { borderTopWidth: 1, marginTop: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  title: { fontSize: 13 },
  notice: { fontSize: 12, lineHeight: NOTICE_LINE },
  roomForLogo: { width: LOGO.width + 6, height: 1 },
  link: { position: 'absolute', left: 0 },
});
