import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { SHARED_NAMESPACE } from '@watchline/i18n';

import { SectionHeader } from '@/components/SectionHeader';
import { useTheme } from '@/contexts/ThemeContext';

export function AboutSection() {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const { colors } = useTheme();
  const text = [styles.text, { color: colors.textSecondary }];
  return (
    <>
      <SectionHeader>{t('about.title')}</SectionHeader>
      <View style={styles.credit} testID="profile-about">
        <Pressable
          onPress={() => void Linking.openURL('https://www.themoviedb.org')}
          hitSlop={16}
          style={styles.link}
          accessibilityRole="link"
          accessibilityLabel={t('about.tmdbSite')}
          testID="profile-about-tmdb"
        >
          <Image
            source={require('../../../assets/tmdb-logo.svg')}
            style={styles.logo}
            contentFit="contain"
          />
        </Pressable>
        <Text style={text}>{t('about.source')}</Text>
        <Text style={text}>{t('about.notice')}</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  credit: { gap: 8 },
  link: { alignSelf: 'flex-start' },
  logo: { width: 108, height: 14 },
  text: { fontSize: 13, lineHeight: 18 },
});
