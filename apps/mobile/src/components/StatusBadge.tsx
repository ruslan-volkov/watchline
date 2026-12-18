import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/contexts/ThemeContext';
import { useRerenderOnLanguageChange } from '@/lib/phoneLanguage';
import { statusLabel } from '@/lib/i18n';
import type { WatchStatus } from '@watchline/domain';

export function StatusBadge({ status }: { status: WatchStatus }) {
  useRerenderOnLanguageChange();
  const { status: statusColors } = useTheme();
  const c = statusColors[status];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <Text style={[styles.label, { color: c.fg }]}>{statusLabel(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
});
