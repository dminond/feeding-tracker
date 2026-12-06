import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottleSheet } from '@/components/bottle-sheet';
import { LastFeedCard } from '@/components/last-feed-card';
import { SideToggle } from '@/components/side-toggle';
import { TodaySheet } from '@/components/today-sheet';
import { isOnboarded } from '@/db/settings';
import { usePrefs } from '@/hooks/prefs';
import { useFeeds } from '@/hooks/use-feeds';
import { useNow } from '@/hooks/use-now';
import { formatAmount, type Milk, milkLabel, nextSide, type Side } from '@/lib/feeds';
import { type Palette, roundedFont, usePalette } from '@/theme';

const FOOTER_HEIGHT = 56;
const UNDO_MS = 5000;

export default function Home() {
  const db = useSQLiteContext();
  // Read synchronously so a first launch goes straight to onboarding without a flash.
  const [onboarded] = useState(() => isOnboarded(db));
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <Tracker />;
}

function Tracker() {
  const c = usePalette();
  const s = styles(c);
  const now = useNow();
  const { mode, unit, lastBottle, setLastBottle } = usePrefs();
  const { babyName, last, lastBreast, today, log, logBottle, undoLast, setLastTime } = useFeeds();
  const [showUndo, setShowUndo] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [bottleOpen, setBottleOpen] = useState(false);
  // Remounts the bottle sheet on each open so it starts from the last bottle.
  const [bottleKey, setBottleKey] = useState(0);
  const undoTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const offerUndo = () => {
    setShowUndo(true);
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setShowUndo(false), UNDO_MS);
  };

  const onSide = async (side: Side) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await log(side);
    offerUndo();
  };

  const openBottle = () => {
    setSheetOpen(false);
    setBottleKey((k) => k + 1);
    setBottleOpen(true);
  };

  const onBottle = async (amountMl: number, milk: Milk | null) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setBottleOpen(false);
    setLastBottle({ amountMl, milk });
    await logBottle(amountMl, milk);
    offerUndo();
  };

  const suggested = nextSide(lastBreast);

  const onUndo = async () => {
    clearTimeout(undoTimer.current);
    setShowUndo(false);
    await undoLast();
  };

  return (
    <View style={s.root}>
      <SafeAreaView style={s.safe} edges={['top', 'bottom', 'left', 'right']}>
        <View style={s.topBar}>
          <Pressable
            onPress={() => router.push('/history')}
            style={({ pressed }) => [s.topButton, pressed && { opacity: 0.6 }]}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="History">
            <Text style={s.topButtonText}>🗓️</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [s.topButton, pressed && { opacity: 0.6 }]}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Settings">
            <Text style={s.topButtonText}>⚙︎</Text>
          </Pressable>
        </View>
        <View style={s.main}>
          <Text style={s.title}>🍼 {babyName ? `${babyName}'s feeds` : 'Feeding Tracker'}</Text>
          {mode === 'bottle' ? (
            <Pressable
              onPress={openBottle}
              style={({ pressed }) => [s.bigBottle, pressed && { transform: [{ scale: 0.97 }] }]}
              accessibilityRole="button">
              <Text style={s.bigBottleTitle}>🍼 Log a bottle</Text>
              <Text style={s.bigBottleSub}>
                {formatAmount(lastBottle.amountMl, unit)}
                {lastBottle.milk ? ` ${milkLabel(lastBottle.milk)}` : ''}
              </Text>
            </Pressable>
          ) : (
            <SideToggle selected={lastBreast?.side ?? undefined} onPress={onSide} />
          )}
          {mode === 'combo' && (
            <Pressable
              onPress={openBottle}
              style={({ pressed }) => [s.bottlePill, pressed && { transform: [{ scale: 0.95 }] }]}
              accessibilityRole="button"
              accessibilityLabel="Log a bottle">
              <Text style={s.bottlePillText}>🍼 Bottle</Text>
            </Pressable>
          )}
          <LastFeedCard
            last={last}
            now={now}
            unit={unit}
            emptyText={mode === 'bottle' ? 'No feeds yet — log a bottle' : 'No feeds yet — tap a side'}
            showUndo={showUndo}
            onUndo={onUndo}
            onSetTime={setLastTime}
          />
          <Text style={s.next}>
            {mode !== 'bottle' && suggested ? (
              <>
                Next side: <Text style={s.nextStrong}>{suggested}</Text>
              </>
            ) : (
              ''
            )}
          </Text>
        </View>
      </SafeAreaView>

      <TodaySheet open={sheetOpen} feeds={today} unit={unit} onClose={() => setSheetOpen(false)} footerHeight={FOOTER_HEIGHT} />

      <SafeAreaView edges={['bottom']} style={s.footerWrap} pointerEvents="box-none">
        <Pressable
          style={s.footer}
          onPress={() => setSheetOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityState={{ expanded: sheetOpen }}
          accessibilityLabel={`${today.length} ${today.length === 1 ? 'feed' : 'feeds'} today. Show list.`}>
          <Text style={s.count}>{today.length}</Text>
          <Text style={s.footerLabel}>{today.length === 1 ? 'feed today' : 'feeds today'}</Text>
          <Text style={[s.footerLabel, { transform: [{ rotate: sheetOpen ? '180deg' : '0deg' }] }]}>⌃</Text>
        </Pressable>
      </SafeAreaView>

      <BottleSheet
        key={bottleKey}
        open={bottleOpen}
        unit={unit}
        initial={lastBottle}
        onClose={() => setBottleOpen(false)}
        onLog={onBottle}
      />
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    safe: { flex: 1, paddingHorizontal: 20, paddingBottom: FOOTER_HEIGHT },
    topBar: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    topButton: { padding: 8 },
    topButtonText: { fontSize: 22, color: c.muted },
    main: { flex: 1, width: '100%', maxWidth: 420, alignSelf: 'center', justifyContent: 'center' },
    title: { fontFamily: roundedFont, textAlign: 'center', fontSize: 18, fontWeight: '600', color: c.muted, marginBottom: 28 },
    bigBottle: {
      backgroundColor: c.bottle,
      borderRadius: 999,
      paddingVertical: 26,
      alignItems: 'center',
      shadowColor: c.shadow,
      shadowOpacity: 1,
      shadowRadius: 15,
      shadowOffset: { width: 0, height: 10 },
      elevation: 4,
    },
    bigBottleTitle: { fontFamily: roundedFont, fontSize: 26, fontWeight: '700', color: c.onBottle },
    bigBottleSub: { fontFamily: roundedFont, fontSize: 15, fontWeight: '600', color: c.onBottle, opacity: 0.8, marginTop: 4 },
    bottlePill: {
      alignSelf: 'center',
      marginTop: 16,
      marginBottom: -12,
      backgroundColor: c.card,
      borderRadius: 999,
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderWidth: 2,
      borderColor: c.bottle,
    },
    bottlePillText: { fontFamily: roundedFont, fontSize: 16, fontWeight: '700', color: c.text },
    next: { fontFamily: roundedFont, textAlign: 'center', marginTop: 18, fontSize: 16, color: c.muted, minHeight: 20 },
    nextStrong: { color: c.text, fontWeight: '700' },
    footerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
    footer: { height: FOOTER_HEIGHT, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 10, paddingTop: 10 },
    count: { fontFamily: roundedFont, fontSize: 29, fontWeight: '700', color: c.text },
    footerLabel: { fontFamily: roundedFont, fontSize: 16, color: c.muted },
  });
