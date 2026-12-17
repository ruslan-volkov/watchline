import { useAuth } from '@watchline/client';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { useTheme } from '@/contexts/ThemeContext';

export function ProfileUnavailable() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { retryProfile } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const retry = () => {
    if (retrying) return;
    setRetrying(true);
    void retryProfile().finally(() => setRetrying(false));
  };
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <EmptyState
        icon="cloud-offline-outline"
        title={t('profileUnavailable.title')}
        message={t('profileUnavailable.body')}
        actionLabel={retrying ? t('common.loading') : t('common.retry')}
        onAction={retry}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center' },
});
