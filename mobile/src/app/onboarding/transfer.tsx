import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { OnboardingPage } from '@/components/onboarding-page';
import { extractPayload } from '@/lib/transfer';
import { type Palette, roundedFont, usePalette } from '@/theme';

type Choice = 'new' | 'web';

/** Step 2: new user, or bringing history over from the web app? */
export default function Transfer() {
  const c = usePalette();
  const s = styles(c);
  const [choice, setChoice] = useState<Choice>();

  const paste = async () => {
    const text = await Clipboard.getStringAsync();
    const d = text ? extractPayload(text) : null;
    if (!d) {
      Alert.alert(
        'No transfer link found',
        'In the web app, tap "Move to the app", then "Copy link instead", and come back here.',
      );
      return;
    }
    router.push({ pathname: '/import', params: { d } });
  };

  return (
    <OnboardingPage
      step={2}
      hero="📲"
      title="Have you used the web version?"
      body="If you've been tracking feeds in the web app, you can bring your history with you."
      footer={
        choice === 'web' ? (
          <>
            <Button title="Paste a transfer link" variant="secondary" onPress={paste} />
            <Button title="Skip — start fresh" variant="text" onPress={() => router.push('/onboarding/name')} />
          </>
        ) : (
          <Button title="Continue" disabled={!choice} onPress={() => router.push('/onboarding/name')} />
        )
      }>
      <View style={s.options}>
        <Option
          c={c}
          emoji="✨"
          title="I'm new here"
          subtitle="Start with a clean slate"
          selected={choice === 'new'}
          onPress={() => setChoice('new')}
        />
        <Option
          c={c}
          emoji="🌐"
          title="I used the web app"
          subtitle="Bring my feeds over"
          selected={choice === 'web'}
          onPress={() => setChoice('web')}
        />
      </View>

      {choice === 'web' && (
        <Animated.View entering={FadeIn.duration(300)} style={s.steps}>
          <Step c={c} n={1} text="Open Feeding Tracker the way you usually do (home screen icon or browser)." />
          <Step c={c} n={2} text='Tap "Move to the app" at the top.' />
          <Step c={c} n={3} text='Tap "Open in app". Your feeds will appear here.' />
        </Animated.View>
      )}
    </OnboardingPage>
  );
}

function Option(props: { c: Palette; emoji: string; title: string; subtitle: string; selected: boolean; onPress(): void }) {
  const s = styles(props.c);
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: props.selected }}
      style={({ pressed }) => [s.option, props.selected && s.optionSelected, pressed && { transform: [{ scale: 0.98 }] }]}>
      <Text style={s.optionEmoji}>{props.emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={s.optionTitle}>{props.title}</Text>
        <Text style={s.optionSubtitle}>{props.subtitle}</Text>
      </View>
      <View style={[s.radio, props.selected && s.radioSelected]} />
    </Pressable>
  );
}

function Step({ c, n, text }: { c: Palette; n: number; text: string }) {
  const s = styles(c);
  return (
    <View style={s.step}>
      <View style={s.stepNum}>
        <Text style={s.stepNumText}>{n}</Text>
      </View>
      <Text style={s.stepText}>{text}</Text>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    options: { gap: 12 },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: c.card,
      borderRadius: 20,
      padding: 18,
      borderWidth: 2,
      borderColor: 'transparent',
      shadowColor: c.shadow,
      shadowOpacity: 1,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    optionSelected: { borderColor: c.left },
    optionEmoji: { fontSize: 28 },
    optionTitle: { fontFamily: roundedFont, fontSize: 18, fontWeight: '700', color: c.text },
    optionSubtitle: { fontFamily: roundedFont, fontSize: 15, color: c.muted, marginTop: 2 },
    radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.track },
    radioSelected: { borderColor: c.left, backgroundColor: c.left },
    steps: { marginTop: 24, gap: 14 },
    step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: c.track, alignItems: 'center', justifyContent: 'center' },
    stepNumText: { fontFamily: roundedFont, fontSize: 14, fontWeight: '700', color: c.text },
    stepText: { flex: 1, fontFamily: roundedFont, fontSize: 16, lineHeight: 22, color: c.text },
  });
