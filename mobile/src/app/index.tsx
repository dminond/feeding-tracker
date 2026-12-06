import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LastFeedCard } from '@/components/last-feed-card';
import { SideToggle } from '@/components/side-toggle';
import { TodaySheet } from '@/components/today-sheet';
import { isOnboarded } from '@/db/settings';
import { useFeeds } from '@/hooks/use-feeds';
import { useNow } from '@/hooks/use-now';
import { otherSide, type Side } from '@/lib/feeds';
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
  const { babyName, last, today, log, undoLast, setLastTime } = useFeeds();
  const [showUndo, setShowUndo] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const undoTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const onSide = async (side: Side) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await log(side);
    setShowUndo(true);
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setShowUndo(false), UNDO_MS);
  };

  const onUndo = async () => {
    clearTimeout(undoTimer.current);
    setShowUndo(false);
    await undoLast();
  };

  return (
    <View style={s.root}>
      <SafeAreaView style={s.safe} edges={['top', 'bottom', 'left', 'right']}>
        <Pressable
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [s.gear, pressed && { opacity: 0.6 }]}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Settings">
          <Text style={s.gearText}>⚙︎</Text>
        </Pressable>
        <View style={s.main}>
          <Text style={s.title}>🍼 {babyName ? `${babyName}'s feeds` : 'Feeding Tracker'}</Text>
          <SideToggle selected={last?.side} onPress={onSide} />
          <LastFeedCard last={last} now={now} showUndo={showUndo} onUndo={onUndo} onSetTime={setLastTime} />
          <Text style={s.next}>
            {last ? (
              <>
                Next time: <Text style={s.nextStrong}>{otherSide(last.side)}</Text>
              </>
            ) : (
              ''
            )}
          </Text>
        </View>
      </SafeAreaView>

      <TodaySheet open={sheetOpen} feeds={today} onClose={() => setSheetOpen(false)} footerHeight={FOOTER_HEIGHT} />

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
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    safe: { flex: 1, paddingHorizontal: 20, paddingBottom: FOOTER_HEIGHT },
    gear: { alignSelf: 'flex-end', padding: 8, marginTop: 4 },
    gearText: { fontSize: 24, color: c.muted },
    main: { flex: 1, width: '100%', maxWidth: 420, alignSelf: 'center', justifyContent: 'center' },
    title: { fontFamily: roundedFont, textAlign: 'center', fontSize: 18, fontWeight: '600', color: c.muted, marginBottom: 28 },
    next: { fontFamily: roundedFont, textAlign: 'center', marginTop: 18, fontSize: 16, color: c.muted, minHeight: 20 },
    nextStrong: { color: c.text, fontWeight: '700' },
    footerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
    footer: { height: FOOTER_HEIGHT, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 10, paddingTop: 10 },
    count: { fontFamily: roundedFont, fontSize: 29, fontWeight: '700', color: c.text },
    footerLabel: { fontFamily: roundedFont, fontSize: 16, color: c.muted },
  });
