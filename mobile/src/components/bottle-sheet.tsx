import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AMOUNT_PRESETS, AMOUNT_RANGE, AMOUNT_STEP, fromMl, type Milk, toMl, type VolumeUnit } from '@/lib/feeds';
import type { LastBottle } from '@/hooks/prefs';
import { type Palette, roundedFont, usePalette } from '@/theme';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';

interface Props {
  open: boolean;
  unit: VolumeUnit;
  /** Starting values. Remount (change `key`) each time the sheet opens to reset to these. */
  initial: LastBottle;
  onClose(): void;
  onLog(amountMl: number, milk: Milk | null): void;
}

const MILKS: { value: Milk; label: string }[] = [
  { value: 'breast_milk', label: 'Breast milk' },
  { value: 'formula', label: 'Formula' },
];

/** Log a bottle: amount (stepper + presets) and what was in it. Opens on the last bottle's values. */
export function BottleSheet({ open, unit, initial, onClose, onLog }: Props) {
  const c = usePalette();
  const s = styles(c);
  const [amount, setAmount] = useState(() => fromMl(initial.amountMl, unit));
  const [milk, setMilk] = useState<Milk | null>(initial.milk);
  const { min, max } = AMOUNT_RANGE[unit];
  const step = AMOUNT_STEP[unit];

  const change = (next: number) => {
    const clamped = Math.min(max, Math.max(min, Math.round(next / step) * step));
    if (clamped !== amount) Haptics.selectionAsync().catch(() => {});
    setAmount(clamped);
  };

  return (
    <BottomSheet open={open} onClose={onClose} zIndex={20} accessibilityLabel="Log a bottle">
      <Text style={s.title}>🍼 BOTTLE</Text>

      <View style={s.stepper}>
        <StepButton c={c} label="−" onPress={() => change(amount - step)} disabled={amount <= min} a11y="Less" />
        <Text style={s.amount} accessibilityLiveRegion="polite">
          {amount}
          <Text style={s.unit}> {unit}</Text>
        </Text>
        <StepButton c={c} label="+" onPress={() => change(amount + step)} disabled={amount >= max} a11y="More" />
      </View>

      <View style={s.presets}>
        {AMOUNT_PRESETS[unit].map((p) => (
          <Pressable
            key={p}
            onPress={() => change(p)}
            style={({ pressed }) => [s.preset, p === amount && s.presetOn, pressed && { transform: [{ scale: 0.95 }] }]}
            accessibilityRole="button"
            accessibilityState={{ selected: p === amount }}>
            <Text style={[s.presetText, p === amount && s.presetTextOn]}>{p}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.segment} accessibilityRole="radiogroup">
        {MILKS.map((m) => (
          <Pressable
            key={m.value}
            // Tap the selected option again to clear it: what's in the bottle is optional.
            onPress={() => setMilk(milk === m.value ? null : m.value)}
            style={[s.segmentItem, milk === m.value && s.segmentOn]}
            accessibilityRole="radio"
            accessibilityState={{ checked: milk === m.value }}>
            <Text style={[s.segmentText, milk === m.value && s.segmentTextOn]}>{m.label}</Text>
          </Pressable>
        ))}
      </View>

      <Button title="Log bottle" onPress={() => onLog(toMl(amount, unit), milk)} style={{ marginTop: 20 }} />
    </BottomSheet>
  );
}

function StepButton({ c, label, onPress, disabled, a11y }: { c: Palette; label: string; onPress(): void; disabled: boolean; a11y: string }) {
  const s = styles(c);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [s.step, disabled && { opacity: 0.35 }, pressed && { transform: [{ scale: 0.92 }] }]}>
      <Text style={s.stepText}>{label}</Text>
    </Pressable>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    title: { fontFamily: roundedFont, textAlign: 'center', fontSize: 13, fontWeight: '600', letterSpacing: 1, color: c.muted },
    stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28, marginTop: 14 },
    step: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.track, alignItems: 'center', justifyContent: 'center' },
    stepText: { fontFamily: roundedFont, fontSize: 28, fontWeight: '600', color: c.text, marginTop: -2 },
    amount: { fontFamily: roundedFont, fontSize: 52, fontWeight: '800', color: c.text, minWidth: 140, textAlign: 'center', fontVariant: ['tabular-nums'] },
    unit: { fontSize: 22, fontWeight: '600', color: c.muted },
    presets: { flexDirection: 'row', gap: 8, marginTop: 18 },
    preset: { flex: 1, backgroundColor: c.track, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
    presetOn: { backgroundColor: c.bottle },
    presetText: { fontFamily: roundedFont, fontSize: 15, fontWeight: '700', color: c.text },
    presetTextOn: { color: c.onBottle },
    segment: { flexDirection: 'row', backgroundColor: c.track, borderRadius: 999, padding: 4, marginTop: 16 },
    segmentItem: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center' },
    segmentOn: { backgroundColor: c.raised, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
    segmentText: { fontFamily: roundedFont, fontSize: 15, fontWeight: '600', color: c.muted },
    segmentTextOn: { color: c.text },
  });
