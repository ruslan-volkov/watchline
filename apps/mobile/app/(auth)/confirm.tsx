import { useLinkingURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { useTheme } from '@/contexts/ThemeContext';
import { signInFromLink, useClient } from '@watchline/client';

/**
 * Where an e-mail confirmation link leads back to (`confirmationUrl`), from a cold start or
 * into the running app: signs the User in from the link, after which the guard moves them
 * on, a new User to Username onboarding. A link that can't sign in says the address may be
 * confirmed all the same, and offers to sign in.
 */
export default function Confirm() {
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
          title="Ce lien ne peut plus te connecter"
          message="Ton adresse est peut-être déjà confirmée : le lien a peut-être expiré ou déjà servi. Connecte-toi avec ton e-mail et ton mot de passe."
          actionLabel="Se connecter"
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
