import { Link } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { WrittenLogo } from '@/components/WrittenLogo';
import { useTheme } from '@/contexts/ThemeContext';
import { signIn, useClient } from '@watchline/client';
import { signInErrorMessage } from '@/features/auth/authError';
import { track } from '@/lib/analytics';
import { errorReports } from '@/lib/errorReports';

export default function SignIn() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const client = useClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signIn(client, email, password);
      track('signed_in', { method: 'email' });
    } catch (err) {
      setError(signInErrorMessage(err, errorReports.reportAuthFailure));
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.content}>
          <WrittenLogo />
          <Text style={[styles.tagline, { color: colors.textPrimary }]}>{t('signIn.tagline')}</Text>

          <View style={styles.form}>
            <TextField
              label={t('signIn.email')}
              testID="sign-in-email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder={t('signIn.emailPlaceholder')}
            />
            <TextField
              label={t('signIn.password')}
              testID="sign-in-password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
            />
            {error ? (
              <Text testID="sign-in-error" style={[styles.error, { color: colors.danger }]}>
                {error}
              </Text>
            ) : null}
            <Button
              label={t('signIn.submit')}
              testID="sign-in-submit"
              onPress={onSignIn}
              loading={loading}
              disabled={!email || !password}
              style={{ marginTop: 6 }}
            />
          </View>

          <View style={styles.footer}>
            <Text style={{ color: colors.textSecondary }}>{t('signIn.noAccount')} </Text>
            <Link
              href="/(auth)/sign-up"
              testID="sign-in-create-account"
              style={[styles.link, { color: colors.accentInk }]}
            >
              {t('signIn.signUp')}
            </Link>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 28, justifyContent: 'center' },
  tagline: { fontSize: 26, fontWeight: '700', lineHeight: 32, marginTop: 16, marginBottom: 32 },
  form: {},
  error: { fontSize: 14, marginBottom: 8, marginLeft: 4 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  link: { fontWeight: '700' },
});
