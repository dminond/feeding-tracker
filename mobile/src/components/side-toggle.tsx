import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';

import type { Side } from '@/lib/feeds';
import { type Palette, roundedFont, usePalette } from '@/theme';

const PAD = 8;

interface Props {
  /** The side of the most recent feed, highlighted by the sliding pill. */
  selected: Side | undefined;
  onPress(side: Side): void;
}

export function SideToggle({ selected, onPress }: Props) {
  const c = usePalette();
  const s = styles(c);
  const [width, setWidth] = useState(0);
  const half = (width - PAD * 2) / 2;

  const pillStyle = useAnimatedStyle(() => ({
    opacity: withTiming(selected ? 1 : 0, { duration: 300 }),
    backgroundColor: withTiming(selected === 'right' ? c.right : c.left, { duration: 300 }),
    transform: [{ translateX: withSpring(selected === 'right' ? half : 0, { damping: 14, stiffness: 180 }) }],
  }));

  return (
    <View
      style={s.track}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="radiogroup"
      accessibilityLabel="Feeding side">
      {width > 0 && <Animated.View pointerEvents="none" style={[s.pill, { width: half }, pillStyle]} />}
      {(['left', 'right'] as const).map((side) => (
        <Pressable
          key={side}
          onPress={() => onPress(side)}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === side }}
          style={({ pressed }) => [s.button, pressed && { transform: [{ scale: 0.96 }] }]}>
          <Text style={[s.label, selected === side && s.labelSelected]}>{side === 'left' ? 'Left' : 'Right'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      backgroundColor: c.track,
      borderRadius: 999,
      padding: PAD,
      shadowColor: c.shadow,
      shadowOpacity: 1,
      shadowRadius: 15,
      shadowOffset: { width: 0, height: 10 },
      elevation: 4,
    },
    pill: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, borderRadius: 999 },
    button: { flex: 1, paddingVertical: 34, alignItems: 'center', borderRadius: 999 },
    label: { fontFamily: roundedFont, fontSize: 26, fontWeight: '700', color: c.muted },
    labelSelected: { color: '#fff' },
  });
