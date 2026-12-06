import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

import { type Palette, roundedFont, usePalette } from '@/theme';

interface Props {
  title: string;
  onPress(): void;
  variant?: 'primary' | 'secondary' | 'text';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}

export function Button({ title, onPress, variant = 'primary', disabled, loading, style }: Props) {
  const c = usePalette();
  const s = styles(c);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        s.base,
        s[variant],
        (disabled || loading) && { opacity: 0.5 },
        pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? c.bg : c.text} />
      ) : (
        <Text style={[s.label, variant === 'primary' && s.labelPrimary, variant === 'text' && s.labelText]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    base: { minHeight: 56, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
    primary: { backgroundColor: c.text },
    secondary: { backgroundColor: c.track },
    text: { minHeight: 44 },
    label: { fontFamily: roundedFont, fontSize: 18, fontWeight: '700', color: c.text },
    labelPrimary: { color: c.bg },
    labelText: { fontSize: 16, fontWeight: '600', color: c.muted },
  });
