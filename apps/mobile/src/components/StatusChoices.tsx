import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/contexts/ThemeContext';
import { statusLabel } from '@/lib/i18n';
import { statusCode } from '@/lib/testIds';
import type { WatchStatus } from '@watchline/domain';

const STATUS_OPTIONS: WatchStatus[] = ['plan_to_watch', 'watching', 'completed'];

interface Props {
  title: string;
  onChoose: (status: WatchStatus) => void;
}

export function StatusChoices({ title, onChoose }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <>
      <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
        {title}
      </Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>{t('statusSheet.addAs')}</Text>
      {STATUS_OPTIONS.map((status) => (
        <Pressable
          key={status}
          onPress={() => onChoose(status)}
          testID={`status-sheet-${statusCode(status)}`}
          style={[styles.option, { borderColor: colors.border }]}
          accessibilityRole="button"
        >
          <Text style={[styles.optionText, { color: colors.textPrimary }]}>
            {statusLabel(status)}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMeta} />
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '700' },
  sub: { fontSize: 14, marginTop: 4, marginBottom: 16 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  optionText: { fontSize: 16, fontWeight: '600' },
});
