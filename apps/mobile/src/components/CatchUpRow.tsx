import { Ionicons } from '@expo/vector-icons';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AnimatedCheck } from '@/components/AnimatedCheck';
import { CardRow, cardRowGap } from '@/components/CardRow';
import type { CheckMark } from '@/components/checkMark';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';

export interface CatchUpRowItem {
  key: string;
  seed: string;
  title: string;
  posterPath: string | null;
  backdropPath?: string | null;
  subtitle: string;
  episode?: { seasonNumber: number; episodeNumber: number };
}

interface Props {
  item: CatchUpRowItem;
  onOpen: () => void;
  onMark?: CheckMark;
  completesSeason?: boolean;
  onPause?: () => void;
  testID?: string;
}

export function CatchUpRow({ item, onOpen, onMark, onPause, completesSeason, testID }: Props) {
  const { colors } = useTheme();
  const { spacing, density } = useDensity();
  const { t } = useTranslation();
  const swipeRef = useRef<SwipeableMethods>(null);

  const epKey = item.episode
    ? `${item.episode.seasonNumber}-${item.episode.episodeNumber}`
    : 'movie';

  const flash = useSharedValue(0);
  const washStyle = useAnimatedStyle(() => ({ opacity: flash.value * READABLE_WASH_OPACITY }));

  const handleMark = () => {
    flash.value = withSequence(
      withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 620, easing: Easing.inOut(Easing.quad) }),
    );
    return onMark?.();
  };

  const renderRightActions = () => (
    <Pressable
      onPress={() => {
        swipeRef.current?.close();
        onPause?.();
      }}
      style={[
        styles.pauseAction,
        {
          backgroundColor: colors.surfaceAlt,
          borderRadius: spacing.posterRadius,
          marginBottom: cardRowGap(density),
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={t('catchUpRow.pause')}
    >
      <Ionicons name="pause" size={20} color={colors.textSecondary} />
      <Text style={[styles.pauseText, { color: colors.textSecondary }]}>
        {t('catchUpRow.pauseShort')}
      </Text>
    </Pressable>
  );

  const content = (
    <CardRow
      seed={item.seed}
      title={item.title}
      posterPath={item.posterPath}
      backdropPath={item.backdropPath}
      subtitle={item.subtitle}
      onPress={onOpen}
      testID={testID}
      overlay={
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.accent }, washStyle]}
        />
      }
      right={
        onMark ? (
          <AnimatedCheck
            key={epKey}
            onMark={handleMark}
            completesSeason={completesSeason}
            accessibilityLabel={item.episode ? t('mark.episode') : t('mark.movie')}
          />
        ) : undefined
      }
    />
  );

  return (
    <Animated.View
      layout={LinearTransition.duration(260)}
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(160)}
    >
      {onPause ? (
        <ReanimatedSwipeable
          ref={swipeRef}
          renderRightActions={renderRightActions}
          overshootRight={false}
          rightThreshold={40}
          friction={1.6}
        >
          {content}
        </ReanimatedSwipeable>
      ) : (
        content
      )}
    </Animated.View>
  );
}

const READABLE_WASH_OPACITY = 0.18;

const styles = StyleSheet.create({
  pauseAction: {
    width: 78,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    marginLeft: 6,
  },
  pauseText: { fontSize: 12, fontWeight: '600' },
});
