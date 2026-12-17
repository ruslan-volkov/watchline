import { useLinkingURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { useTheme } from '@/contexts/ThemeContext';
import { signInFromLink, useClient } from '@watchline/client';

export default function Confirm() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const client = useClient();
  const url = useLinkingURL();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    signInFromLink(client, url ?? '').catch(() => {
      if (active) setFailedUrl(url);
    });
    return () => {
      active = false;
    };
  }, [client, url]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {failedUrl === url ? (
        <EmptyState
          icon="mail-unread-outline"
          title={t('confirm.failedTitle')}
          message={t('confirm.failedBody')}
          actionLabel={t('confirm.signIn')}
          onAction={() => router.replace('/(auth)/sign-in')}
        />
      ) : (
        <ActivityIndicator color={colors.textSecondary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center' },
});
