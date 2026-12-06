import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { bottleTotalMl, type Feed, formatAmount, formatClock, formatGap, milkLabel, type VolumeUnit } from '@/lib/feeds';
import { type Palette, roundedFont, usePalette } from '@/theme';
import { BottomSheet } from './bottom-sheet';

interface Props {
  open: boolean;
  feeds: Feed[];
  unit: VolumeUnit;
  onClose(): void;
  /** Height reserved at the bottom for the "N feeds today" footer, which stays on top. */
  footerHeight: number;
}

/** Bottom sheet listing today's feeds, newest first. */
export function TodaySheet({ open, feeds, unit, onClose, footerHeight }: Props) {
  const c = usePalette();
  const s = styles(c);
  const newestFirst = [...feeds].reverse();
  const bottleMl = bottleTotalMl(feeds);

  return (
    <BottomSheet open={open} onClose={onClose} bottomInset={footerHeight} zIndex={1} accessibilityLabel="Today's feeds">
      <Text style={s.title}>TODAY&apos;S FEEDS</Text>
      {bottleMl > 0 && <Text style={s.total}>{formatAmount(bottleMl, unit)} from bottles</Text>}
      <ScrollView style={{ maxHeight: 360 }}>
        {newestFirst.length === 0 && <Text style={s.empty}>No feeds yet today</Text>}
        {newestFirst.map((f, i) => {
          const prev = newestFirst[i + 1];
          const color = f.kind === 'bottle' ? c.bottle : f.side === 'left' ? c.left : c.right;
          return (
            <View key={f.id} style={[s.row, i === newestFirst.length - 1 && { borderBottomWidth: 0 }]}>
              <Text style={s.time}>{formatClock(f.startedAt)}</Text>
              <View style={[s.dot, { backgroundColor: color }]} />
              <View style={{ flexShrink: 1 }}>
                <Text style={s.what}>
                  {f.kind === 'bottle'
                    ? `Bottle${f.amountMl != null ? ` · ${formatAmount(f.amountMl, unit)}` : ''}`
                    : f.side === 'left'
                      ? 'Left'
                      : 'Right'}
                </Text>
                {f.kind === 'bottle' && f.milk && <Text style={s.sub}>{milkLabel(f.milk)}</Text>}
              </View>
              <Text style={s.gap}>{prev ? formatGap(f.startedAt, prev.startedAt) : ''}</Text>
            </View>
          );
        })}
      </ScrollView>
      <Pressable
        onPress={() => {
          onClose();
          router.push('/history');
        }}
        style={({ pressed }) => [s.more, pressed && { opacity: 0.6 }]}
        accessibilityRole="button">
        <Text style={s.moreText}>See all history ›</Text>
      </Pressable>
    </BottomSheet>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    title: { fontFamily: roundedFont, textAlign: 'center', fontSize: 13, fontWeight: '600', letterSpacing: 1, color: c.muted },
    total: { fontFamily: roundedFont, textAlign: 'center', fontSize: 14, color: c.muted, marginTop: 4 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.track,
    },
    time: { fontFamily: roundedFont, fontSize: 17, fontWeight: '600', color: c.text, minWidth: 80 },
    dot: { width: 12, height: 12, borderRadius: 6 },
    what: { fontFamily: roundedFont, fontSize: 17, color: c.text },
    sub: { fontFamily: roundedFont, fontSize: 13, color: c.muted, marginTop: 1 },
    gap: { fontFamily: roundedFont, marginLeft: 'auto', fontSize: 14, color: c.muted },
    more: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16, marginTop: 4 },
    moreText: { fontFamily: roundedFont, fontSize: 15, fontWeight: '600', color: c.muted },
    empty: { fontFamily: roundedFont, textAlign: 'center', color: c.muted, paddingVertical: 12 },
  });
