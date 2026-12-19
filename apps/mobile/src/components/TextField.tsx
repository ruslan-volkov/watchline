import type { ComponentRef, Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/contexts/ThemeContext';
import type { ColorTokens } from '@watchline/tokens';

export type TextFieldHandle = ComponentRef<typeof TextInput>;

export function controlEdge(colors: ColorTokens) {
  return { borderWidth: 1, borderColor: colors.controlBorder };
}

interface Props extends TextInputProps {
  label?: string;
  error?: string;
  ref?: Ref<TextFieldHandle>;
}

export function TextField({ label, error, style, ref, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textMeta}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            ...controlEdge(colors),
            ...(error ? { borderColor: colors.danger } : null),
            color: colors.textPrimary,
          },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginLeft: 4 },
  input: {
    height: 50,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  error: { fontSize: 13, marginTop: 6, marginLeft: 4 },
});
