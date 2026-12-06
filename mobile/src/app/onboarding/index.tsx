import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { OnboardingPage } from '@/components/onboarding-page';
import { SideToggle } from '@/components/side-toggle';
import { otherSide, type Side } from '@/lib/feeds';
import { roundedFont, usePalette } from '@/theme';

/** Step 1: what the app does, with a live toggle to play with. */
export default function Welcome() {
  const c = usePalette();
  const [side, setSide] = useState<Side>('left');
  const [touched, setTouched] = useState(false);

  // Gently alternate sides until the user tries it themselves.
  useEffect(() => {
    if (touched) return;
    const timer = setInterval(() => setSide(otherSide), 1600);
    return () => clearInterval(timer);
  }, [touched]);

  const onPress = (s: Side) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setTouched(true);
    setSide(s);
  };

  return (
    <OnboardingPage
      step={1}
      hero="🍼"
      title="Which side was it?"
      body="Tap Left or Right when a feed starts. We'll remember the side and the time, and tell you which side is next."
      footer={<Button title="Get started" onPress={() => router.push('/onboarding/transfer')} />}>
      <SideToggle selected={side} onPress={onPress} />
      <View style={styles.next}>
        <Text style={[styles.nextText, { color: c.muted }]}>
          Next time: <Text style={{ color: c.text, fontWeight: '700' }}>{otherSide(side)}</Text>
        </Text>
      </View>
    </OnboardingPage>
  );
}

const styles = StyleSheet.create({
  next: { marginTop: 18, alignItems: 'center' },
  nextText: { fontFamily: roundedFont, fontSize: 16 },
});
