import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text } from 'react-native';

import { SHARED_NAMESPACE } from '@watchline/i18n';

import { useTheme } from '@/contexts/ThemeContext';

const PRIVACY_POLICY = 'https://ostensibly.app/privacy';

export function PrivacyPolicyLink({ align = 'left' }: { align?: 'left' | 'center' }) {
  const { t, i18n } = useTranslation(SHARED_NAMESPACE);
  const { colors } = useTheme();
  return (
    <Text
      onPress={() => void Linking.openURL(`${PRIVACY_POLICY}?lang=${i18n.language}`)}
      accessibilityRole="link"
      testID="privacy-policy"
      style={[styles.link, { color: colors.textSecondary, textAlign: align }]}
    >
      {t('feedback.privacyPolicy')}
    </Text>
  );
}

const styles = StyleSheet.create({
  link: { fontSize: 14, lineHeight: 20, paddingVertical: 12, textDecorationLine: 'underline' },
});
