import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/contexts/ThemeContext';
import { tapHaptic } from '@/lib/haptics';

interface Props {
  value?: number | null;
  size?: number;
  onChange?: (value: number) => void;
  testID?: string;
}

export function RatingStars({ value, size = 22, onChange, testID }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const filled = value ?? 0;
  const interactive = typeof onChange === 'function';

  const zoneId = (v: number) => (testID ? `${testID}-${String(v).replace('.', '-')}` : undefined);

  const pick = (v: number) => {
    tapHaptic();
    onChange?.(v);
  };

  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((star) => {
        const name = filled >= star ? 'star' : filled >= star - 0.5 ? 'star-half' : 'star-outline';
        const color = filled >= star - 0.5 ? colors.star : colors.starEmpty;
        return (
          <View key={star} style={[styles.star, { width: size, height: size }]}>
            <Ionicons name={name} size={size} color={color} />
            {interactive ? (
              <>
                <Pressable
                  style={[styles.zone, { left: 0, width: size / 2 }]}
                  onPress={() => pick(star - 0.5)}
                  testID={zoneId(star - 0.5)}
                  accessibilityRole="button"
                  accessibilityLabel={t('ratingStars.rate', { rating: star - 0.5 })}
                />
                <Pressable
                  style={[styles.zone, { right: 0, width: size / 2 }]}
                  onPress={() => pick(star)}
                  testID={zoneId(star)}
                  accessibilityRole="button"
                  accessibilityLabel={t('ratingStars.rate', { rating: star })}
                />
              </>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  star: { alignItems: 'center', justifyContent: 'center' },
  zone: { position: 'absolute', top: 0, bottom: 0 },
});
