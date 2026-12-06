import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { Button } from '@/components/button';
import { OnboardingPage } from '@/components/onboarding-page';
import { getCurrentBabyId, setBabyName } from '@/db/feeds-repo';
import { markOnboarded } from '@/db/settings';
import { roundedFont, usePalette } from '@/theme';

/** Step 3: optional baby name, then into the app. */
export default function Name() {
  const db = useSQLiteContext();
  const c = usePalette();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const finish = async (withName: boolean) => {
    setSaving(true);
    try {
      if (withName && name.trim()) await setBabyName(db, await getCurrentBabyId(db), name);
      await markOnboarded(db);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingPage
      step={4}
      hero="👶"
      title="Who are we feeding?"
      body="Add your baby's name to make it yours. You can skip this."
      footer={
        <>
          <Button title="Start tracking" loading={saving} onPress={() => finish(true)} />
          <Button title="Skip" variant="text" onPress={() => finish(false)} />
        </>
      }>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Baby's name"
        placeholderTextColor={c.muted}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
        maxLength={40}
        onSubmitEditing={() => finish(true)}
        style={[styles.input, { backgroundColor: c.card, color: c.text, shadowColor: c.shadow }]}
        accessibilityLabel="Baby's name"
      />
    </OnboardingPage>
  );
}

const styles = StyleSheet.create({
  input: {
    fontFamily: roundedFont,
    fontSize: 22,
    fontWeight: '600',
    textAlign: 'center',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 20,
    shadowOpacity: 1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
});
