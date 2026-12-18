import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { CardRow } from '@/components/CardRow';
import { useTheme } from '@/contexts/ThemeContext';
import type { RecommendationItem } from '@watchline/domain';
import { storedMediaCode } from '@/lib/testIds';
import { useNudgeBlock } from './useNudgeBlock';

interface Props {
  item: RecommendationItem;
  adding: boolean;
  onOpen: () => void;
  onAdd: () => void;
  onDismiss: () => void;
  onNudge: () => void;
}

function Pill({
  label,
  onPress,
  primary,
  pending = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID: string;
  primary?: boolean;
  pending?: boolean;
}) {
  const { colors } = useTheme();
  const color = primary ? colors.accentText : colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={pending}
      testID={testID}
      hitSlop={6}
      style={[styles.pill, { backgroundColor: primary ? colors.accent : colors.surfaceAlt }]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: pending, busy: pending }}
    >
      <Text style={[styles.pillText, { color, opacity: pending ? 0 : 1 }]}>{label}</Text>
      {pending ? <ActivityIndicator color={color} size="small" style={styles.spinner} /> : null}
    </Pressable>
  );
}

/** One recommendation, sent or received. The arrow and "De / À" carry the direction;
 *  the accent is kept for what's new, so it keeps meaning "this needs you". */
export function RecommendationRow({ item, adding, onOpen, onAdd, onDismiss, onNudge }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { rec, direction, other, unseen, inMyList } = item;
  const name = other?.username ? `@${other.username}` : t('recommendationRow.someone');
  const subtitle = t(direction === 'received' ? 'recommendationRow.from' : 'recommendationRow.to', {
    name,
    type: t(`mediaType.${rec.media.media_type}`),
  });
  const blocked = useNudgeBlock(rec);
  const rowId = `recommendations-${direction}-${storedMediaCode(rec.media)}`;
  const sentStatus = rec.added_at ? 'added' : rec.nudge_count > 0 ? 'nudged' : 'sent';

  return (
    <CardRow
      seed={`${rec.media.tmdb_id}`}
      title={rec.media.title}
      posterPath={rec.media.poster_path}
      backdropPath={rec.media.backdrop_path}
      subtitle={subtitle}
      onPress={onOpen}
      testID={rowId}
      style={unseen ? { borderLeftWidth: 3, borderLeftColor: colors.accentInk } : undefined}
      right={
        unseen ? (
          <View
            style={[styles.dot, { backgroundColor: colors.accentInk }]}
            accessibilityLabel={t('recommendationRow.new')}
          />
        ) : undefined
      }
      footer={
        <View style={styles.footer}>
          {rec.message ? (
            <Text
              testID={`${rowId}-message`}
              style={[styles.message, { color: colors.textSecondary }]}
            >
              {`« ${rec.message} »`}
            </Text>
          ) : null}
          {direction === 'received' ? (
            inMyList ? (
              <Text
                testID={`${rowId}-status-in-list`}
                style={[styles.status, { color: colors.textMeta }]}
              >
                {t('recommendationRow.inList')}
              </Text>
            ) : (
              <View style={styles.actions}>
                <Pill
                  label={t('recommendationRow.add')}
                  testID={`${rowId}-add`}
                  onPress={onAdd}
                  primary
                  pending={adding}
                />
                <Pill
                  label={t('recommendationRow.notForMe')}
                  testID={`${rowId}-dismiss`}
                  onPress={onDismiss}
                />
              </View>
            )
          ) : (
            <View style={styles.actions}>
              <Text
                testID={`${rowId}-status-${sentStatus}`}
                style={[styles.status, { color: colors.textMeta }]}
              >
                {rec.added_at
                  ? t('recommendationRow.added')
                  : rec.nudge_count > 0
                    ? t('recommendationRow.nudged', { count: rec.nudge_count })
                    : t('recommendationRow.sent')}
              </Text>
              {blocked === null ? (
                <Pill
                  label={t('recommendationRow.nudge')}
                  testID={`${rowId}-nudge`}
                  onPress={onNudge}
                />
              ) : blocked === 'cooldown' ? (
                <Text
                  testID={`${rowId}-status-cooldown`}
                  style={[styles.status, { color: colors.textMeta }]}
                >
                  {t('recommendationRow.cooldown')}
                </Text>
              ) : null}
            </View>
          )}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  dot: { width: 9, height: 9, borderRadius: 5 },
  footer: { marginTop: 8, gap: 8 },
  message: { fontSize: 14, fontStyle: 'italic', lineHeight: 19 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  status: { fontSize: 13, fontWeight: '600' },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  pillText: { fontSize: 13, fontWeight: '700' },
  spinner: StyleSheet.absoluteFill,
});
