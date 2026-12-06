import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { OnboardingPage } from '@/components/onboarding-page';
import { type FeedingMode, usePrefs } from '@/hooks/prefs';
import { type Palette, roundedFont, usePalette } from '@/theme';

const OPTIONS: { mode: FeedingMode; emoji: string; title: string; subtitle: string }[] = [
  { mode: 'breast', emoji: '🤱', title: 'Breastfeeding', subtitle: 'Track sides and times' },
  { mode: 'combo', emoji: '🤱🍼', title: 'Both', subtitle: 'Breast and bottle, in one log' },
  { mode: 'bottle', emoji: '🍼', title: 'Bottle', subtitle: 'Formula or pumped milk, with amounts' },
];

/** Step 2: tailor the home screen to how the baby is fed. Changeable later in Settings. */
export default function Feeding() {
  const c = usePalette();
  const s = styles(c);
  const { mode, setMode } = usePrefs();

  return (
    <OnboardingPage
      step={2}
      hero="🤱"
      title="How are you feeding?"
      body="We'll set things up to match. You can change this anytime."
      footer={<Button title="Continue" onPress={() => router.push('/onboarding/transfer')} />}>
      <View style={s.options}>
        {OPTIONS.map((o) => {
          const selected = mode === o.mode;
          return (
            <Pressable
              key={o.mode}
              onPress={() => setMode(o.mode)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              style={({ pressed }) => [s.option, selected && s.optionSelected, pressed && { transform: [{ scale: 0.98 }] }]}>
              <Text style={s.emoji}>{o.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{o.title}</Text>
                <Text style={s.subtitle}>{o.subtitle}</Text>
              </View>
              <View style={[s.radio, selected && s.radioSelected]} />
            </Pressable>
          );
        })}
      </View>
    </OnboardingPage>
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
    emoji: { fontSize: 26, minWidth: 44, textAlign: 'center' },
    title: { fontFamily: roundedFont, fontSize: 18, fontWeight: '700', color: c.text },
    subtitle: { fontFamily: roundedFont, fontSize: 15, color: c.muted, marginTop: 2 },
    radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.track },
    radioSelected: { borderColor: c.left, backgroundColor: c.left },
  });
