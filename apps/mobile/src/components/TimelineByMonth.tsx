import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import {
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { PosterPlaceholder } from '@/components/PosterPlaceholder';
import { SectionHeader } from '@/components/SectionHeader';
import { useTheme } from '@/contexts/ThemeContext';
import { useRerenderOnLanguageChange } from '@/lib/phoneLanguage';
import {
  type ByMonthItem,
  byMonthScrollTarget,
  groupByMonth,
  type MediaType,
} from '@watchline/domain';
import { byMonthSubtitleText, dayMonthText, monthHeaderText } from '@/lib/i18n';

interface Props {
  items: ByMonthItem[];
  today: string;
  onOpen: (tmdbId: number, type: MediaType) => void;
  screenPadding: number;
  scrollRef?: RefObject<ScrollLike | null>;
  onBeforeJump?: () => void;
  autoJump?: boolean;
}

interface ScrollLike {
  scrollTo: (opts: { x?: number; y?: number; animated?: boolean }) => void;
}

const MIN_COLS = 1;
const MAX_COLS = 5;
const GAP = 10;

export function TimelineByMonth({
  items,
  today,
  onOpen,
  screenPadding,
  scrollRef,
  onBeforeJump,
  autoJump = true,
}: Props) {
  const { colors } = useTheme();
  useRerenderOnLanguageChange();
  const [columns, setColumns] = useState(3);

  const rootY = useRef<number | null>(null);
  const monthY = useRef<number | null>(null);
  const jumped = useRef(false);
  const tryJump = () => {
    if (
      !autoJump ||
      jumped.current ||
      rootY.current == null ||
      monthY.current == null ||
      !scrollRef?.current
    ) {
      return;
    }
    onBeforeJump?.();
    scrollRef.current.scrollTo({
      y: Math.max(0, rootY.current + monthY.current - 12),
      animated: false,
    });
    jumped.current = true;
  };

  const step = useCallback(
    (zoomIn: boolean) =>
      setColumns((c) => (zoomIn ? Math.max(MIN_COLS, c - 1) : Math.min(MAX_COLS, c + 1))),
    [],
  );

  const pinch = useMemo(
    () =>
      Gesture.Pinch().onEnd((e) => {
        'worklet';
        if (e.scale > 1.2) runOnJS(step)(true);
        else if (e.scale < 0.85) runOnJS(step)(false);
      }),
    [step],
  );

  const months = useMemo(() => groupByMonth(items, today), [items, today]);
  const targetKey = byMonthScrollTarget(months, today);

  const availWidth = Dimensions.get('window').width - screenPadding * 2;
  const posterW = (availWidth - GAP * (columns - 1)) / columns;
  const listMode = columns === 1;

  return (
    <GestureDetector gesture={pinch}>
      <View
        onLayout={(e: LayoutChangeEvent) => {
          rootY.current = e.nativeEvent.layout.y;
          tryJump();
        }}
      >
        {months.map((month) => (
          <View
            key={month.key}
            onLayout={
              month.key === targetKey
                ? (e: LayoutChangeEvent) => {
                    monthY.current = e.nativeEvent.layout.y;
                    tryJump();
                  }
                : undefined
            }
          >
            <SectionHeader>{monthHeaderText(month.header)}</SectionHeader>
            <View style={styles.grid}>
              {month.items.map((it) =>
                listMode ? (
                  <Pressable
                    key={it.key}
                    style={styles.listRow}
                    onPress={() => onOpen(it.tmdbId, it.mediaType)}
                    accessibilityRole="button"
                  >
                    <PosterPlaceholder
                      seed={it.seed}
                      title={it.title}
                      posterPath={it.posterPath}
                      width={46}
                    />
                    <View style={styles.listText}>
                      <Text numberOfLines={1} style={[styles.title, { color: colors.textPrimary }]}>
                        {it.title}
                      </Text>
                      <Text numberOfLines={1} style={[styles.sub, { color: colors.textSecondary }]}>
                        {dayMonthText(it.date)} · {byMonthSubtitleText(it.subtitle)}
                      </Text>
                    </View>
                  </Pressable>
                ) : (
                  <Pressable
                    key={it.key}
                    style={{ width: posterW, marginBottom: 14 }}
                    onPress={() => onOpen(it.tmdbId, it.mediaType)}
                    accessibilityRole="button"
                  >
                    <View>
                      <PosterPlaceholder
                        seed={it.seed}
                        title={it.title}
                        posterPath={it.posterPath}
                        width={posterW}
                      />
                      <View style={[styles.datePill, { backgroundColor: colors.overlay }]}>
                        <Text style={styles.datePillText}>{dayMonthText(it.date)}</Text>
                      </View>
                    </View>
                    {columns <= 3 ? (
                      <>
                        <Text
                          numberOfLines={1}
                          style={[styles.gridTitle, { color: colors.textPrimary }]}
                        >
                          {it.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.gridSub, { color: colors.textMeta }]}
                        >
                          {byMonthSubtitleText(it.subtitle)}
                        </Text>
                      </>
                    ) : null}
                  </Pressable>
                ),
              )}
            </View>
          </View>
        ))}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  listRow: { width: '100%', flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  listText: { flex: 1, marginLeft: 12 },
  title: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  sub: { fontSize: 13, fontWeight: '500' },
  datePill: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  datePillText: { color: '#fff', fontSize: 10, fontWeight: '600' },
  gridTitle: { fontSize: 13, fontWeight: '600', marginTop: 5 },
  gridSub: { fontSize: 11, fontWeight: '500', marginTop: 1 },
});
