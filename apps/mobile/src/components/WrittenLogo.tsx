import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/contexts/ThemeContext';

const LOGOS = {
  light: {
    source: require('../../assets/logo-on-light-tile.svg'),
    size: { width: 237, height: 50 },
  },
  dark: {
    source: require('../../assets/logo-on-dark-transparent.svg'),
    size: { width: 239, height: 37.4 },
  },
};

export function WrittenLogo() {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  const { source, size } = LOGOS[scheme];
  return (
    <Image
      source={source}
      style={size}
      contentFit="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('common.brand')}
    />
  );
}
