import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/contexts/ThemeContext';
import { downloadStateText } from '@/lib/i18n';
import type { DownloadState } from '@watchline/domain';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function useStateLook(state: DownloadState): { icon: IconName; color: string } {
  const { colors } = useTheme();
  switch (state.kind) {
    case 'none':
      return { icon: 'cloud-download-outline', color: colors.textMeta };
    case 'wanted':
    case 'queued':
      return { icon: 'time-outline', color: colors.accentInk };
    case 'downloading':
      return { icon: 'arrow-down-circle-outline', color: colors.accentInk };
    case 'downloaded':
      return { icon: 'cloud-done-outline', color: colors.success };
    case 'partial':
      return { icon: 'cloud-download-outline', color: colors.accentInk };
  }
}

interface Handlers {
  state: DownloadState;
  disabled?: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

export function DownloadIcon({ state, disabled, onPress, onLongPress }: Handlers) {
  const { t } = useTranslation();
  const { icon, color } = useStateLook(state);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || state.kind === 'downloaded'}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={downloadStateText(state, t('nasDownload.request'))}
    >
      <Ionicons name={icon} size={20} color={color} />
    </Pressable>
  );
}

export function DownloadRow({
  idleLabel,
  testID,
  ...handlers
}: Handlers & { idleLabel: string; testID: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { icon, color } = useStateLook(handlers.state);
  return (
    <Pressable
      onPress={handlers.onPress}
      onLongPress={handlers.onLongPress}
      disabled={handlers.disabled || handlers.state.kind === 'downloaded'}
      testID={`${testID}-${handlers.state.kind}`}
      style={[styles.row, { borderColor: colors.border }]}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={22} color={color} />
      <View style={styles.text}>
        <Text style={[styles.label, { color: colors.textPrimary }]}>
          {downloadStateText(handlers.state, idleLabel)}
        </Text>
        {handlers.state.kind === 'none' ? (
          <Text style={[styles.hint, { color: colors.textMeta }]}>
            {t('nasDownload.longPressHint')}
          </Text>
        ) : null}
      </View>
    </Pressable>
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
    marginBottom: 12,
  },
  text: { flex: 1 },
  label: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 12, marginTop: 2 },
});
