import { useAuth } from '@watchline/client';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { useTheme } from '@/contexts/ThemeContext';

/** Where the guard holds a signed-in User whose profile could not be read, so a failed
 *  read never passes for a missing Username. */
export function ProfileUnavailable() {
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
        title="Profil indisponible"
        message="Ton profil n’a pas pu être chargé. Vérifie ta connexion."
        actionLabel={retrying ? 'Chargement…' : 'Réessayer'}
        onAction={retry}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center' },
});
