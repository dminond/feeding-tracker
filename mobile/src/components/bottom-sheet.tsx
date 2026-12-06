import { type ReactNode, useEffect } from 'react';
import { Pressable, StyleSheet, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Palette, usePalette } from '@/theme';

interface Props {
  open: boolean;
  onClose(): void;
  children: ReactNode;
  /** Extra space at the bottom (e.g. for a footer that stays on top of the sheet). */
  bottomInset?: number;
  /** Raise above other sheets/footers. */
  zIndex?: number;
  accessibilityLabel?: string;
  style?: ViewStyle;
}

const OFFSCREEN = 900;

/** A sheet that slides up from the bottom over a dimmed backdrop. Tap the backdrop to close. */
export function BottomSheet({ open, onClose, children, bottomInset = 0, zIndex = 10, accessibilityLabel, style }: Props) {
  const c = usePalette();
  const s = styles(c);
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, { duration: 350, easing: Easing.bezier(0.3, 0.9, 0.3, 1) });
  }, [open, progress]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * OFFSCREEN }] }));

  return (
    <>
      <Animated.View
        style={[StyleSheet.absoluteFill, s.backdrop, { zIndex }, backdropStyle]}
        pointerEvents={open ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        style={[s.sheet, { zIndex: zIndex + 1, paddingBottom: bottomInset + insets.bottom + 16 }, sheetStyle, style]}
        pointerEvents={open ? 'auto' : 'none'}
        accessibilityViewIsModal={open}
        accessibilityLabel={accessibilityLabel}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
        {children}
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
  });
