import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type Palette, roundedFont, usePalette } from '@/theme';

interface Props {
  /** 1-based step for the progress dots; omit to hide them. */
  step?: number;
  totalSteps?: number;
  /** Big visual at the top: an emoji or any element. */
  hero: ReactNode;
  title: string;
  body?: string;
  children?: ReactNode;
  /** Buttons pinned to the bottom. */
  footer: ReactNode;
}

/** Shared layout for onboarding and import screens: dots, hero, title, body, content, footer. */
export function OnboardingPage({ step, totalSteps = 3, hero, title, body, children, footer }: Props) {
  const c = usePalette();
  const s = styles(c);

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {step != null && (
          <View style={s.dots} accessibilityLabel={`Step ${step} of ${totalSteps}`}>
            {Array.from({ length: totalSteps }, (_, i) => (
              <View key={i} style={[s.dot, i + 1 === step && s.dotActive, i + 1 < step && s.dotDone]} />
            ))}
          </View>
        )}

        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" bounces={false}>
          <Animated.View entering={FadeInDown.duration(500)} style={s.hero}>
            {typeof hero === 'string' ? (
              <View style={s.heroCircle}>
                <Text style={s.heroEmoji}>{hero}</Text>
              </View>
            ) : (
              hero
            )}
          </Animated.View>
          <Animated.Text entering={FadeInDown.delay(100).duration(500)} style={s.title} accessibilityRole="header">
            {title}
          </Animated.Text>
          {body && (
            <Animated.Text entering={FadeInDown.delay(180).duration(500)} style={s.body}>
              {body}
            </Animated.Text>
          )}
          {children && (
            <Animated.View entering={FadeInDown.delay(260).duration(500)} style={s.children}>
              {children}
            </Animated.View>
          )}
        </ScrollView>

        <Animated.View entering={FadeInDown.delay(340).duration(500)} style={s.footer}>
          {footer}
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingTop: 12 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.track },
    dotActive: { width: 24, backgroundColor: c.left },
    dotDone: { backgroundColor: c.left },
    content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 24, maxWidth: 480, width: '100%', alignSelf: 'center' },
    hero: { alignItems: 'center', marginBottom: 32 },
    heroCircle: {
      width: 132,
      height: 132,
      borderRadius: 66,
      backgroundColor: c.card,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: c.shadow,
      shadowOpacity: 1,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
      elevation: 6,
    },
    heroEmoji: { fontSize: 64 },
    title: { fontFamily: roundedFont, fontSize: 30, fontWeight: '700', color: c.text, textAlign: 'center' },
    body: { fontFamily: roundedFont, fontSize: 17, lineHeight: 24, color: c.muted, textAlign: 'center', marginTop: 12 },
    children: { marginTop: 28 },
    footer: { paddingHorizontal: 28, paddingBottom: 12, gap: 4, maxWidth: 480, width: '100%', alignSelf: 'center' },
  });
