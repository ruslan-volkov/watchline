import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { SectionHeader } from '@/components/SectionHeader';
import { useTheme } from '@/contexts/ThemeContext';
import { ArrServiceForm } from '@/features/nas/ArrServiceForm';
import { serviceLabels } from '@/features/nas/arrCopy';
import { type ArrService, SERVICES, useAuth, useNasWebhook } from '@watchline/client';
import { askAlert } from '@/lib/alerts';

type WebhookState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; url: string };

export default function Nas() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const webhookApi = useNasWebhook();
  const userId = session?.user.id;
  const [webhook, setWebhook] = useState<WebhookState>({ status: 'loading' });
  // The writes may fail and the address still be there, so only the read decides what shows.
  // Stable while the app's client is (useNasWebhook memoizes on it), so the effect below
  // still loads once per user id.
  const loadWebhook = useCallback(
    async (id: string, beforeLoad: () => Promise<void> = async () => {}) => {
      setWebhook({ status: 'loading' });
      await beforeLoad().catch(() => {});
      await webhookApi.createToken(id).catch(() => {});
      try {
        const url = await webhookApi.fetchUrl(id);
        setWebhook(url ? { status: 'ready', url } : { status: 'failed' });
      } catch {
        setWebhook({ status: 'failed' });
      }
    },
    [webhookApi],
  );
  useEffect(() => {
    if (userId) void loadWebhook(userId);
  }, [userId, loadWebhook]);

  const confirmRegenerate = () => {
    if (!userId) return;
    Alert.alert(t('nas.regenerateTitle'), t('nas.regenerateBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('nas.regenerateConfirm'),
        style: 'destructive',
        onPress: () => loadWebhook(userId, () => webhookApi.deleteToken(userId)),
      },
    ]);
  };
  const confirmClear = (service: ArrService) =>
    askAlert(t('nas.clearTitle', { service: serviceLabels[service] }), t('nas.clearBody'), [
      { text: t('common.cancel'), style: 'cancel', value: false },
      { text: t('nas.clearConfirm'), style: 'destructive', value: true },
    ]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          testID="nas-back"
          accessibilityRole="button"
          accessibilityLabel={t('media.back')}
        >
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{t('nas.title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.intro, { color: colors.textSecondary }]}>{t('nas.intro')}</Text>

        {SERVICES.map((service) => (
          <View key={service}>
            <SectionHeader testID={`nas-${service}-header`}>{serviceLabels[service]}</SectionHeader>
            <ArrServiceForm service={service} confirmClear={confirmClear} />
          </View>
        ))}

        <SectionHeader>{t('nas.webhookSection')}</SectionHeader>
        <Text style={[styles.intro, { color: colors.textSecondary }]}>{t('nas.webhookHint')}</Text>
        <Text
          selectable
          testID={`nas-webhook-${webhook.status}`}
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
              ? t('nas.webhookFailed')
              : t('common.loading')}
        </Text>
        {webhook.status === 'ready' ? (
          <Button
            label={t('nas.regenerate')}
            testID="nas-webhook-regenerate"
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
