import { router } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { type Column, ColumnChart, Legend, SplitBar } from '@/components/charts';
import { usePrefs } from '@/hooks/prefs';
import { useFeedRange } from '@/hooks/use-feed-range';
import { useNow } from '@/hooks/use-now';
import { formatAmount, fromMl } from '@/lib/feeds';
import { computeStats, dayLabel, daysBefore, formatDuration, shortDayLabel } from '@/lib/stats';
import { usePlus } from '@/purchases/plus-provider';
import { type Palette, roundedFont, usePalette } from '@/theme';

const RANGES = [7, 30] as const;
type Range = (typeof RANGES)[number];

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Plus: patterns over the last 7 or 30 days. */
export default function StatsScreen() {
  const { isPlus } = usePlus();
  return isPlus ? <Stats /> : <Locked />;
}

function Locked() {
  const c = usePalette();
  const s = styles(c);
  return (
    <View style={[s.root, s.lockedWrap]}>
      <Text style={s.lockedEmoji}>📊</Text>
      <Text style={s.lockedTitle}>Stats are part of Plus</Text>
      <Text style={s.lockedBody}>See feeds per day, the typical gap between feeds, bottle volume and left/right balance.</Text>
      <Button title="See Plus" onPress={() => router.replace({ pathname: '/paywall', params: { feature: 'history' } })} />
    </View>
  );
}

function Stats() {
  const c = usePalette();
  const s = styles(c);
  const now = useNow();
  const { unit } = usePrefs();
  const [range, setRange] = useState<Range>(7);
  const { loading, feeds } = useFeedRange(daysBefore(now, 29));
  const stats = useMemo(() => computeStats(feeds, range, now), [feeds, range, now]);
  // Selected column; defaults to today (the last column).
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked != null && picked < stats.days.length ? picked : stats.days.length - 1;

  if (loading) return <ActivityIndicator style={{ marginTop: 48 }} color={c.muted} />;

  const anyBreast = stats.days.some((d) => d.breast > 0);
  const anyBottle = stats.days.some((d) => d.bottle > 0);
  const anyVolume = stats.days.some((d) => d.bottleMl > 0);
  const breastColor = c.chartLeft;
  const sel = stats.days[selected];
  const axisLabel = (dayStart: number, i: number) =>
    range <= 7 || i % 5 === (stats.days.length - 1) % 5 ? shortDayLabel(dayStart, range) : '';

  const feedColumns: Column[] = stats.days.map((d, i) => ({
    key: d.dayStart,
    label: axisLabel(d.dayStart, i),
    segments: [
      { value: d.breast, color: breastColor },
      { value: d.bottle, color: c.chartBottle },
    ],
    accessibilityLabel: `${dayLabel(d.dayStart, now)}: ${plural(d.breast + d.bottle, 'feed')}, ${d.breast} breast, ${d.bottle} bottle`,
  }));
  const volumeColumns: Column[] = stats.days.map((d, i) => ({
    key: d.dayStart,
    label: axisLabel(d.dayStart, i),
    segments: [{ value: fromMl(d.bottleMl, unit), color: c.chartBottle }],
    accessibilityLabel: `${dayLabel(d.dayStart, now)}: ${formatAmount(d.bottleMl, unit)} from bottles`,
  }));

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      <View style={s.segment} accessibilityRole="radiogroup">
        {RANGES.map((r) => (
          <Pressable
            key={r}
            onPress={() => {
              setRange(r);
              setPicked(null);
            }}
            style={[s.segmentItem, range === r && s.segmentOn]}
            accessibilityRole="radio"
            accessibilityState={{ checked: range === r }}>
            <Text style={[s.segmentText, range === r && s.segmentTextOn]}>Last {r} days</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.tiles}>
        <Tile c={c} label="Feeds per day" value={stats.avgFeedsPerDay != null ? stats.avgFeedsPerDay.toFixed(1) : '—'} />
        <Tile c={c} label="Typical gap" value={stats.typicalGapMs != null ? formatDuration(stats.typicalGapMs) : '—'} />
        {anyVolume && <Tile c={c} label="Bottle per day" value={formatAmount(stats.avgBottleMlPerDay ?? 0, unit)} />}
      </View>

      <Card c={c} title="Feeds per day">
        <Text style={s.readout}>
          <Text style={s.readoutDay}>{dayLabel(sel.dayStart, now)}</Text>
          {'  '}
          {plural(sel.breast + sel.bottle, 'feed')}
          {anyBreast && anyBottle ? ` · ${sel.breast} breast, ${sel.bottle} bottle` : ''}
        </Text>
        <ColumnChart columns={feedColumns} selected={selected} onSelect={setPicked} />
        {anyBreast && anyBottle && (
          <Legend
            items={[
              { name: 'Breast', color: breastColor },
              { name: 'Bottle', color: c.chartBottle },
            ]}
          />
        )}
      </Card>

      {anyVolume && (
        <Card c={c} title={`Bottle volume (${unit})`}>
          <Text style={s.readout}>
            <Text style={s.readoutDay}>{dayLabel(sel.dayStart, now)}</Text>
            {'  '}
            {formatAmount(sel.bottleMl, unit)}
          </Text>
          <ColumnChart columns={volumeColumns} selected={selected} onSelect={setPicked} />
        </Card>
      )}

      {stats.left + stats.right > 0 && (
        <Card c={c} title="Left & right" subtitle="Breast feeds by side">
          <SplitBar
            parts={[
              { name: 'Left', value: stats.left, color: c.chartLeft },
              { name: 'Right', value: stats.right, color: c.chartRight },
            ]}
          />
        </Card>
      )}

      <Card c={c} title="Daily numbers">
        <View style={[s.tr, s.thead]}>
          <Text style={[s.td, s.tdDay, s.th]}>Day</Text>
          <Text style={[s.td, s.th]}>Feeds</Text>
          {anyBottle && <Text style={[s.td, s.th]}>Bottles</Text>}
          {anyVolume && <Text style={[s.td, s.th]}>{unit}</Text>}
        </View>
        {[...stats.days].reverse().map((d) => (
          <View key={d.dayStart} style={s.tr}>
            <Text style={[s.td, s.tdDay]}>{dayLabel(d.dayStart, now)}</Text>
            <Text style={s.td}>{d.breast + d.bottle}</Text>
            {anyBottle && <Text style={s.td}>{d.bottle}</Text>}
            {anyVolume && <Text style={s.td}>{fromMl(d.bottleMl, unit)}</Text>}
          </View>
        ))}
      </Card>

      <Text style={s.footnote}>Typical gap is the median time between feeds, so one long night doesn&apos;t skew it.</Text>
    </ScrollView>
  );
}

function Tile({ c, label, value }: { c: Palette; label: string; value: string }) {
  const s = styles(c);
  return (
    <View style={s.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={s.tileLabel}>{label}</Text>
      <Text style={s.tileValue} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function Card({ c, title, subtitle, children }: { c: Palette; title: string; subtitle?: string; children: ReactNode }) {
  const s = styles(c);
  return (
    <View style={s.card}>
      <Text style={s.cardTitle} accessibilityRole="header">
        {title}
      </Text>
      {subtitle && <Text style={s.cardSubtitle}>{subtitle}</Text>}
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    content: { padding: 20, paddingBottom: 48, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
    segment: { flexDirection: 'row', backgroundColor: c.track, borderRadius: 999, padding: 3 },
    segmentItem: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
    segmentOn: { backgroundColor: c.raised, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
    segmentText: { fontFamily: roundedFont, fontSize: 15, fontWeight: '600', color: c.muted },
    segmentTextOn: { color: c.text },
    tiles: { flexDirection: 'row', gap: 10 },
    tile: { flex: 1, backgroundColor: c.card, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 12 },
    tileLabel: { fontFamily: roundedFont, fontSize: 12, color: c.muted },
    tileValue: { fontFamily: roundedFont, fontSize: 24, fontWeight: '700', color: c.text, marginTop: 4 },
    card: { backgroundColor: c.card, borderRadius: 20, padding: 18 },
    cardTitle: { fontFamily: roundedFont, fontSize: 17, fontWeight: '700', color: c.text },
    cardSubtitle: { fontFamily: roundedFont, fontSize: 13, color: c.muted, marginTop: 2 },
    readout: { fontFamily: roundedFont, fontSize: 14, color: c.muted, marginBottom: 4 },
    readoutDay: { color: c.text, fontWeight: '700' },
    tr: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.track },
    thead: { paddingTop: 0 },
    th: { color: c.muted, fontSize: 12, fontWeight: '600' },
    td: { flex: 1, textAlign: 'right', fontFamily: roundedFont, fontSize: 14, color: c.text, fontVariant: ['tabular-nums'] },
    tdDay: { flex: 2, textAlign: 'left' },
    footnote: { fontFamily: roundedFont, fontSize: 12, color: c.muted, textAlign: 'center' },
    lockedWrap: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
    lockedEmoji: { fontSize: 48 },
    lockedTitle: { fontFamily: roundedFont, fontSize: 22, fontWeight: '700', color: c.text },
    lockedBody: { fontFamily: roundedFont, fontSize: 16, lineHeight: 22, color: c.muted, textAlign: 'center', marginBottom: 8 },
  });
