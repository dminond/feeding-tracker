import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Feed, formatClock, formatGap } from '@/lib/feeds';
import { type Palette, roundedFont, usePalette } from '@/theme';

interface Props {
  open: boolean;
  feeds: Feed[];
  onClose(): void;
  /** Height reserved at the bottom for the "N feeds today" footer, which stays on top. */
  footerHeight: number;
}

const OFFSCREEN = 800;

/** Bottom sheet listing today's feeds, newest first. */
export function TodaySheet({ open, feeds, onClose, footerHeight }: Props) {
  const c = usePalette();
  const s = styles(c);
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, { duration: 350, easing: Easing.bezier(0.3, 0.9, 0.3, 1) });
  }, [open, progress]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * OFFSCREEN }] }));

  const newestFirst = [...feeds].reverse();

  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, backdropStyle]} pointerEvents={open ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close today's feeds" />
      </Animated.View>
      <Animated.View
        style={[s.sheet, { paddingBottom: footerHeight + insets.bottom + 12 }, sheetStyle]}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
        <Text style={s.title}>TODAY&apos;S FEEDS</Text>
        <ScrollView style={{ maxHeight: 360 }}>
          {newestFirst.length === 0 && <Text style={s.empty}>No feeds yet today</Text>}
          {newestFirst.map((f, i) => {
            const prev = newestFirst[i + 1];
            return (
              <View key={f.id} style={[s.row, i === newestFirst.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={s.time}>{formatClock(f.startedAt)}</Text>
                <View style={[s.dot, { backgroundColor: f.side === 'left' ? c.left : c.right }]} />
                <Text style={s.side}>{f.side === 'left' ? 'Left' : 'Right'}</Text>
                <Text style={s.gap}>{prev ? formatGap(f.startedAt, prev.startedAt) : ''}</Text>
              </View>
            );
          })}
        </ScrollView>
      </Animated.View>
    </>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    backdrop: { backgroundColor: c.backdrop },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      alignSelf: 'center',
      backgroundColor: c.card,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: 22,
      paddingHorizontal: 20,
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowRadius: 15,
      shadowOffset: { width: 0, height: -10 },
      elevation: 12,
    },
    title: { fontFamily: roundedFont, textAlign: 'center', fontSize: 13, fontWeight: '600', letterSpacing: 1, color: c.muted, marginBottom: 10 },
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
    side: { fontFamily: roundedFont, fontSize: 17, color: c.text },
    gap: { fontFamily: roundedFont, marginLeft: 'auto', fontSize: 14, color: c.muted },
    empty: { fontFamily: roundedFont, textAlign: 'center', color: c.muted, paddingVertical: 12 },
  });
