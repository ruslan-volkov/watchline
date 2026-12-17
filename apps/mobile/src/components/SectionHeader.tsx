import { StyleSheet, Text } from 'react-native';

import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';

export function SectionHeader({ children, testID }: { children: string; testID?: string }) {
  const { colors, typography } = useTheme();
  const { spacing } = useDensity();
  return (
    <Text
      testID={testID}
      style={[
        styles.text,
        typography.sectionTitle,
        { color: colors.textMeta, marginBottom: spacing.sm, marginTop: spacing.lg },
      ]}
    >
      {children.toUpperCase()}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {},
});
