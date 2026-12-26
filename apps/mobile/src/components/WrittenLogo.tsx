import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/contexts/ThemeContext';

const LOGOS = {
  light: require('../../assets/logo-on-light-amber.svg'),
  dark: require('../../assets/logo-on-dark-transparent.svg'),
};

const SIZE = { width: 239, height: 37.4 };

export function WrittenLogo() {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  return (
    <Image
      source={LOGOS[scheme]}
      style={SIZE}
      contentFit="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('common.brand')}
    />
  );
}
