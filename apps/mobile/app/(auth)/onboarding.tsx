import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { useAuth } from '@watchline/client';
import { isLongEnoughUsername, MAX_USERNAME_LENGTH } from '@watchline/domain';
import { useTheme } from '@/contexts/ThemeContext';
import { track } from '@/lib/analytics';
import { useUsernameField } from '@/features/profile/useUsernameField';

export default function Onboarding() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { updateProfile } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<'form' | 'done'>('form');
  const usernameField = useUsernameField();
  const { username } = usernameField;
  const [saving, setSaving] = useState(false);

  const initial = username.charAt(0).toUpperCase() || '?';

  const finish = async () => {
    setSaving(true);
    try {
      // Persist only at the end so the session guard doesn't bounce us off
      // the confirmation step early.
      await updateProfile({ username });
      track('onboarding_completed');
      router.replace('/(tabs)');
      router.push('/search');
    } catch (e) {
      usernameField.refuse(e);
      setStep('form');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.content}>
          <View style={[styles.avatar, { backgroundColor: colors.surfaceAlt }]}>
            <Text style={[styles.avatarText, { color: colors.textSecondary }]}>{initial}</Text>
          </View>

          {step === 'form' ? (
            <>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {t('onboarding.title')}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {t('onboarding.body')}
              </Text>
              <View style={styles.form}>
                <TextField
                  label={t('usernameField.label')}
                  testID="onboarding-username"
                  value={usernameField.typed}
                  onChangeText={usernameField.onChangeText}
                  error={usernameField.error}
                  autoFocus={usernameField.error !== undefined}
                  autoCapitalize="none"
                  placeholder={t('usernameField.placeholder')}
                  maxLength={MAX_USERNAME_LENGTH}
                  returnKeyType="done"
                />
                <Button
                  label={t('onboarding.continue')}
                  testID="onboarding-continue"
                  onPress={() => setStep('done')}
                  disabled={!isLongEnoughUsername(username)}
                  style={{ marginTop: 6 }}
                />
              </View>
            </>
          ) : (
            <>
              <Text
                testID="onboarding-welcome"
                style={[styles.title, { color: colors.textPrimary }]}
              >
                {t('onboarding.welcome', { username })}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {t('onboarding.addFirst')}
              </Text>
              <View style={styles.form}>
                <Button
                  label={t('onboarding.addTitle')}
                  testID="onboarding-add-title"
                  onPress={finish}
                  loading={saving}
                />
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 28, justifyContent: 'center' },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  avatarText: { fontSize: 34, fontWeight: '800' },
  title: { fontSize: 26, fontWeight: '700', lineHeight: 32, marginBottom: 10 },
  subtitle: { fontSize: 16, lineHeight: 23, marginBottom: 28 },
  form: {},
});
