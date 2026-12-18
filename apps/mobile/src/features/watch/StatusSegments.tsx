import type { WatchStatus } from '@watchline/domain';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/contexts/ThemeContext';
import { useRerenderOnLanguageChange } from '@/lib/phoneLanguage';
import { statusLabel } from '@/lib/i18n';
import { segmentCode, statusCode } from '@/lib/testIds';
import type { SegmentState } from './pendingStatus';

const STATUSES: WatchStatus[] = ['plan_to_watch', 'watching', 'completed', 'dropped'];

interface Props {
  stateOf: (status: WatchStatus) => SegmentState;
  onChoose: (status: WatchStatus) => void;
}

export function StatusSegments({ stateOf, onChoose }: Props) {
  useRerenderOnLanguageChange();
  const { colors } = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: colors.surfaceAlt }]}>
      {STATUSES.map((s) => {
        const state = stateOf(s);
        const { selected, pending, disabled } = state;
        return (
          <Pressable
            key={s}
            onPress={() => onChoose(s)}
            disabled={pending || disabled}
            testID={`media-status-${statusCode(s)}-${segmentCode(state)}`}
            style={[
              styles.segmentItem,
              selected && { backgroundColor: colors.surface },
              disabled && styles.disabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={statusLabel(s)}
            accessibilityState={{ selected, busy: pending, disabled: pending || disabled }}
          >
            {pending ? (
              <ActivityIndicator size="small" color={colors.accentInk} />
            ) : (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.segmentText,
                  { color: selected ? colors.textPrimary : colors.textSecondary },
                ]}
              >
                {statusLabel(s)}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  segmentItem: {
    flex: 1,
    height: 38,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
  segmentText: { fontSize: 14, fontWeight: '600' },
});
