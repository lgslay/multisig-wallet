import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export const colors = { bg: '#0f1115', card: '#1a1d24', text: '#f2f4f8', muted: '#8a93a6', accent: '#4f8cff', danger: '#ff5c5c' };

export function Button({ title, onPress, disabled, variant = 'primary' }: {
  title: string; onPress: () => void; disabled?: boolean; variant?: 'primary' | 'secondary';
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[s.btn, variant === 'secondary' && s.btnSecondary, disabled && { opacity: 0.5 }]}
    >
      <Text style={s.btnText}>{title}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={[s.input, style]} autoCapitalize="none" autoCorrect={false} {...rest} />
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={s.card}>{children}</View>;
}

export const s = StyleSheet.create({
  screen: { flexGrow: 1, backgroundColor: colors.bg, padding: 20, gap: 16 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  text: { color: colors.text, fontSize: 15 },
  muted: { color: colors.muted, fontSize: 13 },
  mono: { color: colors.text, fontFamily: 'Courier', fontSize: 13 },
  label: { color: colors.muted, fontSize: 13 },
  input: { backgroundColor: colors.card, color: colors.text, borderRadius: 10, padding: 12, fontSize: 15 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 8 },
  btn: { backgroundColor: colors.accent, borderRadius: 12, padding: 14, alignItems: 'center' },
  btnSecondary: { backgroundColor: '#2a2f3a' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8 },
});
