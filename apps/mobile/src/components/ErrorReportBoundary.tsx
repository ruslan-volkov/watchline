import { colorTokens } from '@watchline/tokens';
import {
  type PostHog,
  PostHogErrorBoundary,
  type PostHogErrorBoundaryFallbackProps,
  PostHogProvider,
} from 'posthog-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

function ErrorFallback({ resetError }: PostHogErrorBoundaryFallbackProps) {
  const { t } = useTranslation();
  const colors = colorTokens[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
        {t('errorFallback.title')}
      </Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>
        {t('errorFallback.body')}
      </Text>
      <Pressable
        onPress={resetError}
        style={[styles.button, { backgroundColor: colors.accent }]}
        accessibilityRole="button"
      >
        <Text style={[styles.buttonText, { color: colors.accentText }]}>{t('common.retry')}</Text>
      </Pressable>
    </View>
  );
}

export function ErrorReportBoundary({
  client,
  children,
}: {
  client: PostHog | null;
  children: React.ReactNode;
}) {
  const boundary = <PostHogErrorBoundary fallback={ErrorFallback}>{children}</PostHogErrorBoundary>;
  if (!client) return boundary;
  return (
    <PostHogProvider client={client} autocapture={false}>
      {boundary}
    </PostHogProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  title: { fontSize: 19, fontWeight: '700', marginBottom: 6, textAlign: 'center' },
  message: { fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 20 },
  button: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
  buttonText: { fontSize: 15, fontWeight: '700' },
});
