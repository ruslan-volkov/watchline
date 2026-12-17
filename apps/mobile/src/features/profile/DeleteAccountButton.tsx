import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text } from 'react-native';

import { useAuth } from '@watchline/client';
import { useTheme } from '@/contexts/ThemeContext';
import { useNasConfig } from '@/features/nas/NasConfigContext';

export function DeleteAccountButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { deleteAccount } = useAuth();
  const { forget } = useNasConfig();
  const [deleting, setDeleting] = useState(false);

  const erase = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
    } catch {
      setDeleting(false);
      Alert.alert(t('deleteAccount.failedTitle'), t('deleteAccount.failedBody'));
      return;
    }
    await forget().catch(() => {});
  };

  const confirm = () =>
    Alert.alert(t('deleteAccount.confirmTitle'), t('deleteAccount.confirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('deleteAccount.delete'), style: 'destructive', onPress: () => void erase() },
    ]);

  return (
    <Pressable
      onPress={confirm}
      disabled={deleting}
      style={styles.button}
      accessibilityRole="button"
      accessibilityState={{ disabled: deleting }}
      testID="delete-account"
    >
      {deleting ? (
        <ActivityIndicator color={colors.danger} />
      ) : (
        <Text style={[styles.label, { color: colors.danger }]}>{t('deleteAccount.button')}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  label: { fontSize: 15, fontWeight: '600' },
});
