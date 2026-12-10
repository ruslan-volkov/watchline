import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text } from 'react-native';

import { useAuth } from '@watchline/client';
import { useTheme } from '@/contexts/ThemeContext';
import { useNasConfig } from '@/features/nas/NasConfigContext';

/**
 * Delete Account, behind a confirmation that nothing can be recovered. Once the account is
 * gone, the NAS config is forgotten on this device and the User is signed out, which empties
 * the query cache.
 */
export function DeleteAccountButton() {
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
      Alert.alert('Compte non supprimé', 'La suppression a échoué. Réessaie.');
      return;
    }
    await forget().catch(() => {});
  };

  const confirm = () =>
    Alert.alert(
      'Supprimer ton compte ?',
      'Ton profil, ta liste, tes notes, tes amis et tes recommandations seront effacés pour de bon. Rien ne pourra être récupéré.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => void erase() },
      ],
    );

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
        <Text style={[styles.label, { color: colors.danger }]}>Supprimer mon compte</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  label: { fontSize: 15, fontWeight: '600' },
});
