import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { type ReactNode, useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { getCurrentBaby, setBabyName } from '@/db/feeds-repo';
import { type FeedingMode, usePrefs } from '@/hooks/prefs';
import type { VolumeUnit } from '@/lib/feeds';
import { openLink, PRIVACY_URL, TERMS_URL } from '@/lib/links';
import { pasteTransferLink } from '@/lib/paste-transfer';
import { usePlus } from '@/purchases/plus-provider';
import { type Palette, roundedFont, usePalette } from '@/theme';

const STORE_SUBSCRIPTIONS_URL = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  default: 'https://play.google.com/store/account/subscriptions',
});

export default function Settings() {
  const db = useSQLiteContext();
  const c = usePalette();
  const s = styles(c);
  const plus = usePlus();
  const prefs = usePrefs();
  const [baby, setBaby] = useState<{ id: string; name: string }>();
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    getCurrentBaby(db).then(setBaby).catch(console.error);
  }, [db]);

  const saveName = () => {
    if (baby) setBabyName(db, baby.id, baby.name).catch(console.error);
  };

  const restore = async () => {
    setRestoring(true);
    try {
      const ok = await plus.restore();
      Alert.alert(ok ? 'Plus restored 🎉' : 'Nothing to restore', ok ? undefined : "We couldn't find a Plus purchase for this store account.");
    } catch (e) {
      Alert.alert("Couldn't restore", (e as Error).message);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      {plus.isPlus ? (
        <View style={s.plusCard}>
          <Text style={s.plusEmoji}>✨</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.plusTitle}>Plus is active</Text>
            <Text style={s.plusSubtitle}>{plus.isLifetime ? 'Lifetime — thank you!' : 'Thank you for your support!'}</Text>
          </View>
        </View>
      ) : (
        <Pressable
          style={({ pressed }) => [s.plusCard, s.plusCardUpsell, pressed && { transform: [{ scale: 0.98 }] }]}
          onPress={() => router.push('/paywall')}
          accessibilityRole="button">
          <Text style={s.plusEmoji}>✨</Text>
          <View style={{ flex: 1 }}>
            <Text style={[s.plusTitle, { color: '#fff' }]}>Get Feeding Tracker Plus</Text>
            <Text style={[s.plusSubtitle, { color: '#fff' }]}>Widgets, reminders, full history & more</Text>
          </View>
          <Text style={[s.chevron, { color: '#fff' }]}>›</Text>
        </Pressable>
      )}

      <Section title="Baby" c={c}>
        <View style={s.row}>
          <Text style={s.rowLabel}>Name</Text>
          <TextInput
            value={baby?.name ?? ''}
            onChangeText={(name) => baby && setBaby({ ...baby, name })}
            onEndEditing={saveName}
            placeholder="Add a name"
            placeholderTextColor={c.muted}
            autoCapitalize="words"
            returnKeyType="done"
            maxLength={40}
            style={s.input}
            accessibilityLabel="Baby's name"
          />
        </View>
      </Section>

      <Section title="Feeding" c={c}>
        <View style={s.stack}>
          <Text style={s.rowLabel}>How you feed</Text>
          <Segmented<FeedingMode>
            c={c}
            value={prefs.mode}
            onChange={prefs.setMode}
            options={[
              { value: 'breast', label: 'Breast' },
              { value: 'combo', label: 'Both' },
              { value: 'bottle', label: 'Bottle' },
            ]}
          />
        </View>
        <View style={[s.stack, { borderBottomWidth: 0 }]}>
          <Text style={s.rowLabel}>Bottle amounts</Text>
          <Segmented<VolumeUnit>
            c={c}
            value={prefs.unit}
            onChange={prefs.setUnit}
            options={[
              { value: 'ml', label: 'ml' },
              { value: 'oz', label: 'oz' },
            ]}
          />
        </View>
      </Section>

      <Section title="Your data" c={c}>
        <Row c={c} label="Import from the web app" onPress={pasteTransferLink} />
        <Text style={s.help}>In the web app, tap “Move to the app” → “Copy link instead”, then tap above.</Text>
      </Section>

      <Section title="Purchases" c={c}>
        {plus.isPlus && !plus.isLifetime && (
          <Row c={c} label="Manage subscription" onPress={() => Linking.openURL(plus.managementURL ?? STORE_SUBSCRIPTIONS_URL)} />
        )}
        <Row c={c} label={restoring ? 'Restoring…' : 'Restore purchases'} onPress={restore} disabled={restoring} />
      </Section>

      <Section title="About" c={c}>
        <Row c={c} label="Privacy policy" onPress={() => openLink(PRIVACY_URL)} />
        <Row c={c} label="Terms of use" onPress={() => openLink(TERMS_URL)} />
        <View style={s.row}>
          <Text style={s.rowLabel}>Version</Text>
          <Text style={s.rowValue}>{Constants.expoConfig?.version ?? '—'}</Text>
        </View>
      </Section>

      {__DEV__ && (
        <Section title="Developer" c={c}>
          <View style={s.row}>
            <Text style={s.rowLabel}>Simulate Plus</Text>
            <Switch value={plus.devPlus} onValueChange={plus.setDevPlus} />
          </View>
          <Text style={s.help}>
            {plus.configured ? 'RevenueCat configured.' : 'RevenueCat not configured: paywall shows sample prices.'}
          </Text>
        </Section>
      )}
    </ScrollView>
  );
}

function Section({ title, c, children }: { title: string; c: Palette; children: ReactNode }) {
  const s = styles(c);
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title.toUpperCase()}</Text>
      <View style={s.card}>{children}</View>
    </View>
  );
}

function Segmented<T extends string>({
  c,
  value,
  onChange,
  options,
}: {
  c: Palette;
  value: T;
  onChange(v: T): void;
  options: { value: T; label: string }[];
}) {
  const s = styles(c);
  return (
    <View style={s.segment} accessibilityRole="radiogroup">
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          style={[s.segmentItem, value === o.value && s.segmentOn]}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === o.value }}>
          <Text style={[s.segmentText, value === o.value && s.segmentTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Row({ c, label, onPress, disabled }: { c: Palette; label: string; onPress(): void; disabled?: boolean }) {
  const s = styles(c);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }, disabled && { opacity: 0.5 }]}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.chevron}>›</Text>
    </Pressable>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    content: { padding: 20, paddingBottom: 48, maxWidth: 520, width: '100%', alignSelf: 'center' },
    plusCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: c.card,
      borderRadius: 20,
      padding: 18,
      shadowColor: c.shadow,
      shadowOpacity: 1,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    plusCardUpsell: { backgroundColor: c.left },
    plusEmoji: { fontSize: 30 },
    plusTitle: { fontFamily: roundedFont, fontSize: 18, fontWeight: '800', color: c.text },
    plusSubtitle: { fontFamily: roundedFont, fontSize: 14, color: c.muted, marginTop: 2, opacity: 0.95 },
    section: { marginTop: 28 },
    sectionTitle: { fontFamily: roundedFont, fontSize: 13, fontWeight: '600', letterSpacing: 1, color: c.muted, marginBottom: 8, marginLeft: 8 },
    card: { backgroundColor: c.card, borderRadius: 18, paddingHorizontal: 16 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 52,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.track,
    },
    rowLabel: { fontFamily: roundedFont, fontSize: 17, color: c.text },
    rowValue: { fontFamily: roundedFont, fontSize: 17, color: c.muted },
    input: { flex: 1, textAlign: 'right', fontFamily: roundedFont, fontSize: 17, color: c.text, paddingVertical: 12, marginLeft: 16 },
    chevron: { fontSize: 24, color: c.muted, marginTop: -2 },
    stack: { paddingVertical: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.track },
    segment: { flexDirection: 'row', backgroundColor: c.track, borderRadius: 999, padding: 3 },
    segmentItem: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
    segmentOn: { backgroundColor: c.raised, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
    segmentText: { fontFamily: roundedFont, fontSize: 15, fontWeight: '600', color: c.muted },
    segmentTextOn: { color: c.text },
    help: { fontFamily: roundedFont, fontSize: 13, color: c.muted, paddingVertical: 10, lineHeight: 18 },
  });
