import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { PrivacyPolicyLink } from '@/components/PrivacyPolicyLink';
import { useTheme } from '@/contexts/ThemeContext';

export function AnalyticsQuestion({ onAnswer }: { onAnswer: (shares: boolean) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]} testID="analytics-question">
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
        {t('analyticsQuestion.title')}
      </Text>
      <Text style={[styles.body, { color: colors.textSecondary }]}>
        {t('analyticsQuestion.body')}
      </Text>
      <PrivacyPolicyLink />
      <View style={styles.answers}>
        <Button
          label={t('analyticsQuestion.refuse')}
          variant="secondary"
          style={styles.answer}
          onPress={() => onAnswer(false)}
          testID="analytics-question-refuse"
        />
        <Button
          label={t('analyticsQuestion.accept')}
          variant="secondary"
          style={styles.answer}
          onPress={() => onAnswer(true)}
          testID="analytics-question-accept"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22 },
  answers: { flexDirection: 'row', gap: 12, marginTop: 12 },
  answer: { flex: 1 },
});
