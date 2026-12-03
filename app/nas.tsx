import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { SectionHeader } from '@/components/SectionHeader';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { ArrServiceForm } from '@/features/nas/ArrServiceForm';
import { type ArrService, SERVICES, serviceLabels } from '@/features/nas/config';
import {
  createNasWebhookToken,
  deleteNasWebhookToken,
  fetchNasWebhookUrl,
} from '@/features/nas/webhookApi';
import { askAlert } from '@/lib/alerts';
import { useClient } from '@/lib/clientContext';
import { supabaseConfig } from '@/lib/supabaseConfig';

type WebhookState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; url: string };

export default function Nas() {
  const { colors } = useTheme();
  const router = useRouter();
  const { session } = useAuth();
  const client = useClient();
  const userId = session?.user.id;
  const [webhook, setWebhook] = useState<WebhookState>({ status: 'loading' });
  // The writes may fail and the address still be there, so only the read decides what shows.
  const loadWebhook = async (id: string, beforeLoad: () => Promise<void> = async () => {}) => {
    setWebhook({ status: 'loading' });
    await beforeLoad().catch(() => {});
    await createNasWebhookToken(client, id).catch(() => {});
    try {
      const url = await fetchNasWebhookUrl(client, supabaseConfig.url, id);
      setWebhook(url ? { status: 'ready', url } : { status: 'failed' });
    } catch {
      setWebhook({ status: 'failed' });
    }
  };
  useEffect(() => {
    if (userId) void loadWebhook(userId);
  }, [userId]);

  const confirmRegenerate = () => {
    if (!userId) return;
    Alert.alert(
      'Générer une nouvelle adresse ?',
      'L’ancienne cessera de fonctionner : il faudra coller la nouvelle dans Radarr et Sonarr.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Générer',
          style: 'destructive',
          onPress: () => loadWebhook(userId, () => deleteNasWebhookToken(client, userId)),
        },
      ],
    );
  };
  const confirmClear = (service: ArrService) =>
    askAlert(
      `Supprimer ${serviceLabels[service]} ?`,
      'L’adresse et la clé API seront effacées de cet appareil.',
      [
        { text: 'Annuler', style: 'cancel', value: false },
        { text: 'Supprimer', style: 'destructive', value: true },
      ],
    );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]}>NAS</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // Lifts the focused field above the keyboard; a shrunk view would leave it hidden.
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          Relie Watchline à Radarr (films) et Sonarr (séries) pour lancer un téléchargement depuis
          la fiche d’un titre. La qualité et les langues restent réglées sur le NAS.
        </Text>

        {SERVICES.map((service) => (
          <View key={service}>
            <SectionHeader>{serviceLabels[service]}</SectionHeader>
            <ArrServiceForm service={service} confirmClear={confirmClear} />
          </View>
        ))}

        <SectionHeader>Notification de fin</SectionHeader>
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          Pour être prévenu quand un téléchargement est terminé, ajoute dans Radarr et Sonarr
          (Réglages → Connect → Webhook, événement « On Import ») cette adresse, en POST. Elle est
          personnelle : ne la partage pas.
        </Text>
        <Text
          selectable
          style={[
            styles.webhook,
            {
              color: colors.textPrimary,
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {webhook.status === 'ready'
            ? webhook.url
            : webhook.status === 'failed'
              ? 'Adresse indisponible, réessaie plus tard.'
              : 'Chargement…'}
        </Text>
        {webhook.status === 'ready' ? (
          <Button
            label="Générer une nouvelle adresse"
            variant="secondary"
            onPress={confirmRegenerate}
            style={{ marginTop: 10 }}
          />
        ) : null}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 44,
  },
  title: { fontSize: 18, fontWeight: '700' },
  content: { paddingHorizontal: 20 },
  intro: { fontSize: 14, lineHeight: 20, marginTop: 8 },
  webhook: {
    fontSize: 12,
    lineHeight: 18,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
  },
});
