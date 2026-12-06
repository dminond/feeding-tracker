import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';
import { ActivityIndicator, Alert, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { deleteFeed } from '@/db/feeds-repo';
import { usePrefs } from '@/hooks/prefs';
import { useFeedRange } from '@/hooks/use-feed-range';
import { useNow } from '@/hooks/use-now';
import { bottleTotalMl, describeFeed, type Feed, formatAmount, formatClock, formatGap } from '@/lib/feeds';
import { FREE_HISTORY_DAYS } from '@/lib/plus';
import { dayLabel, daysBefore, groupByDay } from '@/lib/stats';
import { rescheduleReminder } from '@/notifications/reminder';
import { usePlus, usePlusGate } from '@/purchases/plus-provider';
import { type Palette, roundedFont, usePalette } from '@/theme';

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Every feed, grouped by day. Free: the last FREE_HISTORY_DAYS days; Plus: everything. */
export default function History() {
  const db = useSQLiteContext();
  const c = usePalette();
  const s = styles(c);
  const now = useNow();
  const { unit } = usePrefs();
  const { isPlus } = usePlus();
  const gate = usePlusGate();
  const since = isPlus ? 0 : daysBefore(now, FREE_HISTORY_DAYS - 1);
  const { loading, feeds, olderCount, reload } = useFeedRange(since);

  const sections = useMemo(
    () =>
      groupByDay(feeds).map((g) => ({
        key: String(g.dayStart),
        title: dayLabel(g.dayStart, now),
        summary: [plural(g.feeds.length, 'feed'), bottleTotalMl(g.feeds) > 0 ? formatAmount(bottleTotalMl(g.feeds), unit) : null]
          .filter(Boolean)
          .join(' · '),
        data: g.feeds,
      })),
    [feeds, now, unit],
  );
  // For the gap column: each feed's previous (older) feed, across day boundaries.
  const previous = useMemo(() => {
    const m = new Map<string, Feed>();
    feeds.forEach((f, i) => i > 0 && m.set(f.id, feeds[i - 1]));
    return m;
  }, [feeds]);

  const confirmDelete = (f: Feed) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert('Delete this feed?', `${formatClock(f.startedAt)}, ${describeFeed(f, unit)}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          deleteFeed(db, f.id)
            .then(() => {
              reload();
              rescheduleReminder(db);
            })
            .catch(console.error),
      },
    ]);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => gate('history', () => router.push('/stats'))} hitSlop={10} accessibilityRole="button">
              <Text style={s.headerButton}>📊 Stats</Text>
            </Pressable>
          ),
        }}
      />
      {loading ? (
        <ActivityIndicator style={{ marginTop: 48 }} color={c.muted} />
      ) : (
        <SectionList
          style={s.root}
          contentContainerStyle={s.content}
          sections={sections}
          keyExtractor={(f) => f.id}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <View style={s.header}>
              <Text style={s.headerTitle}>{section.title}</Text>
              <Text style={s.headerSummary}>{section.summary}</Text>
            </View>
          )}
          renderItem={({ item: f }) => {
            const prev = previous.get(f.id);
            const color = f.kind === 'bottle' ? c.bottle : f.side === 'left' ? c.left : c.right;
            return (
              <Pressable
                onLongPress={() => confirmDelete(f)}
                style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
                accessibilityHint="Long press to delete">
                <Text style={s.time}>{formatClock(f.startedAt)}</Text>
                <View style={[s.dot, { backgroundColor: color }]} />
                <Text style={s.what} numberOfLines={1}>
                  {describeFeed(f, unit).replace(/^./, (ch) => ch.toUpperCase())}
                </Text>
                <Text style={s.gap}>{prev ? formatGap(f.startedAt, prev.startedAt) : ''}</Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyEmoji}>🍼</Text>
              <Text style={s.emptyText}>No feeds yet. They&apos;ll show up here, day by day.</Text>
            </View>
          }
          ListFooterComponent={
            !isPlus && olderCount > 0 ? (
              <View style={s.locked}>
                <Text style={s.lockedTitle}>🔒 {plural(olderCount, 'earlier feed')}</Text>
                <Text style={s.lockedBody}>
                  Free shows the last {FREE_HISTORY_DAYS} days. Everything is saved: Plus unlocks your full history and stats.
                </Text>
                <Button title="See full history" onPress={() => router.push({ pathname: '/paywall', params: { feature: 'history' } })} />
              </View>
            ) : feeds.length > 0 ? (
              <Text style={s.hint}>Long press a feed to delete it.</Text>
            ) : undefined
          }
        />
      )}
    </>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    content: { paddingHorizontal: 20, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' },
    headerButton: { fontFamily: roundedFont, fontSize: 16, fontWeight: '600', color: c.text },
    header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24, marginBottom: 8, paddingHorizontal: 6 },
    headerTitle: { fontFamily: roundedFont, fontSize: 18, fontWeight: '700', color: c.text },
    headerSummary: { fontFamily: roundedFont, fontSize: 14, color: c.muted },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.card,
      paddingVertical: 13,
      paddingHorizontal: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.track,
    },
    time: { fontFamily: roundedFont, fontSize: 16, fontWeight: '600', color: c.text, minWidth: 74, fontVariant: ['tabular-nums'] },
    dot: { width: 12, height: 12, borderRadius: 6 },
    what: { flex: 1, fontFamily: roundedFont, fontSize: 16, color: c.text },
    gap: { fontFamily: roundedFont, fontSize: 13, color: c.muted },
    empty: { alignItems: 'center', marginTop: 80, gap: 12 },
    emptyEmoji: { fontSize: 44 },
    emptyText: { fontFamily: roundedFont, fontSize: 16, color: c.muted, textAlign: 'center' },
    locked: { marginTop: 28, backgroundColor: c.card, borderRadius: 20, padding: 20, gap: 10 },
    lockedTitle: { fontFamily: roundedFont, fontSize: 18, fontWeight: '700', color: c.text },
    lockedBody: { fontFamily: roundedFont, fontSize: 15, lineHeight: 21, color: c.muted, marginBottom: 6 },
    hint: { fontFamily: roundedFont, fontSize: 13, color: c.muted, textAlign: 'center', marginTop: 20 },
  });
