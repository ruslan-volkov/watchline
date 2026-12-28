import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FeedbackSession } from '@watchline/client';
import { SHARED_NAMESPACE } from '@watchline/i18n';

import { useTheme } from '@/contexts/ThemeContext';
import { FeedbackSheet } from '@/features/feedback/FeedbackSheet';

export function FeedbackRow({
  session,
  onSent,
}: {
  session: FeedbackSession | null;
  onSent: () => void;
}) {
  const { t } = useTranslation();
  const shared = useTranslation(SHARED_NAMESPACE).t;
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        testID="profile-feedback"
        style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
        accessibilityRole="button"
      >
        <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.textSecondary} />
        <View style={styles.text}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {shared('feedback.title')}
          </Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {t('profile.feedback.hint')}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMeta} />
      </Pressable>
      <FeedbackSheet
        visible={open}
        session={session}
        onCancel={() => setOpen(false)}
        onSent={() => {
          setOpen(false);
          onSent();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginTop: 24,
  },
  text: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  hint: { fontSize: 13, lineHeight: 18 },
});
