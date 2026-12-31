import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { PrivacyPolicyLink } from '@/components/PrivacyPolicyLink';
import { useTheme } from '@/contexts/ThemeContext';
import { DeleteAccountButton } from '@/features/profile/DeleteAccountButton';

import type { AgeVerdict } from './ageCheck';

interface Props {
  verdict: Exclude<AgeVerdict, 'allowed'>;
  signedIn: boolean;
  retrying: boolean;
  onRetry: () => void;
  onOpenPlayStore: () => void;
}

export function AgeGate({ verdict, signedIn, retrying, onRetry, onOpenPlayStore }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const underAge = verdict === 'under-age';
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]} testID={`age-check-${verdict}`}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
        {t(underAge ? 'ageCheck.underAgeTitle' : 'ageCheck.neededTitle')}
      </Text>
      <Text style={[styles.body, { color: colors.textSecondary }]}>
        {t(
          underAge
            ? 'ageCheck.underAgeBody'
            : verdict === 'verification-required'
              ? 'ageCheck.verificationBody'
              : 'ageCheck.neededBody',
        )}
      </Text>
      <PrivacyPolicyLink />
      {underAge ? (
        signedIn ? (
          <View style={styles.actions}>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              {t('ageCheck.underAgeDelete')}
            </Text>
            <DeleteAccountButton />
          </View>
        ) : null
      ) : (
        <View style={styles.actions}>
          {verdict === 'verification-required' ? (
            <Button
              label={t('ageCheck.openPlayStore')}
              onPress={onOpenPlayStore}
              testID="age-check-play-store"
            />
          ) : null}
          <Button
            label={t('ageCheck.tryAgain')}
            variant={verdict === 'verification-required' ? 'secondary' : 'primary'}
            loading={retrying}
            onPress={onRetry}
            testID="age-check-retry"
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22 },
  actions: { gap: 12, marginTop: 12 },
});
