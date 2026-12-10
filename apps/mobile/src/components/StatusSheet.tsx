import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/contexts/ThemeContext';
import { statusLabel } from '@/lib/i18n';
import type { WatchStatus } from '@watchline/domain';

const STATUS_OPTIONS: WatchStatus[] = ['plan_to_watch', 'watching', 'completed'];
const DURATION_MS = 280;

interface Props {
  /** The title the sheet is open for; null closes it. */
  title: string | null;
  onChoose: (status: WatchStatus) => void;
  onClose: () => void;
}

/**
 * The "Ajouter comme…" sheet of search. It slides up over a fading backdrop and slides
 * down when it closes, like the Rating sheet. Choosing a Status hands it to `onChoose`;
 * the caller closes the sheet at once.
 */
export function StatusSheet({ title, onChoose, onClose }: Props) {
  const { colors } = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const [sheetHeight, setSheetHeight] = useState(400);
  // The title stays on screen while the sheet slides down, after the caller has let go of it.
  const [shownTitle, setShownTitle] = useState(title);

  useEffect(() => {
    if (title !== null) setShownTitle(title);
    const animation = Animated.timing(progress, {
      toValue: title !== null ? 1 : 0,
      duration: DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && title === null) setShownTitle(null);
    });
    return () => animation.stop();
  }, [title, progress]);

  if (shownTitle === null) return null;

  const open = title !== null;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [sheetHeight, 0] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: progress }]}
      >
        <Pressable style={styles.fill} onPress={onClose} accessible={false} />
      </Animated.View>
      <Animated.View
        style={[styles.sheet, { backgroundColor: colors.surface, transform: [{ translateY }] }]}
        onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}
      >
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        <Text style={[styles.sheetTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          {shownTitle}
        </Text>
        <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>Ajouter comme…</Text>
        {STATUS_OPTIONS.map((status) => (
          <Pressable
            key={status}
            onPress={() => onChoose(status)}
            disabled={!open}
            style={[styles.statusBtn, { borderColor: colors.border }]}
            accessibilityRole="button"
          >
            <Text style={[styles.statusText, { color: colors.textPrimary }]}>
              {statusLabel(status)}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMeta} />
          </Pressable>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 34,
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { fontSize: 20, fontWeight: '700' },
  sheetSub: { fontSize: 14, marginTop: 4, marginBottom: 16 },
  statusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  statusText: { fontSize: 16, fontWeight: '600' },
});
