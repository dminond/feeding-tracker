// Small, dependency-free charts drawn with Views, following the dataviz mark specs:
// columns <= 24px with 4px rounded tops and square baselines, 2px surface gaps
// between stacked segments, hairline recessive gridlines, text in text colors only.

import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import { niceScale } from '@/lib/stats';
import { type Palette, roundedFont, usePalette } from '@/theme';

export interface Segment {
  value: number;
  color: string;
}

export interface Column {
  key: string | number;
  /** Axis label (may be '' to skip). */
  label: string;
  /** Bottom to top. */
  segments: Segment[];
  /** Read aloud by screen readers. */
  accessibilityLabel: string;
}

interface ColumnChartProps {
  columns: Column[];
  selected: number;
  onSelect(index: number): void;
  height?: number;
  formatTick?(v: number): string;
}

const GUTTER = 30;
const GAP = 2;
const MAX_COL = 24;

export function ColumnChart({ columns, selected, onSelect, height = 150, formatTick = String }: ColumnChartProps) {
  const c = usePalette();
  const s = styles(c);
  const [width, setWidth] = useState(0);
  const totals = columns.map((col) => col.segments.reduce((sum, seg) => sum + seg.value, 0));
  const { max, ticks } = niceScale(Math.max(...totals, 0), 3);
  const slot = width > 0 ? (width - GUTTER) / columns.length : 0;
  const colWidth = Math.max(3, Math.min(MAX_COL, slot * 0.6));
  const toPx = (v: number) => (v / max) * height;

  return (
    <View style={{ paddingTop: 8 }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ height, flexDirection: 'row' }}>
        {/* Gridlines + tick labels */}
        {ticks.map((t) => (
          <View key={t} pointerEvents="none" style={[s.grid, { bottom: toPx(t) }]}>
            <Text style={s.tick}>{formatTick(t)}</Text>
            <View style={[s.gridLine, t === 0 && s.baseline]} />
          </View>
        ))}
        <View style={{ width: GUTTER }} />
        {width > 0 &&
          columns.map((col, i) => {
            const visible = col.segments.filter((seg) => seg.value > 0);
            return (
              <Pressable
                key={col.key}
                onPress={() => onSelect(i)}
                style={[s.slot, { width: slot }, i === selected && s.slotSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected: i === selected }}
                accessibilityLabel={col.accessibilityLabel}>
                <View style={{ width: colWidth, flexDirection: 'column-reverse' }}>
                  {visible.map((seg, j) => {
                    const top = j === visible.length - 1;
                    // Segments above the first give GAP px of their height to a surface gap below them.
                    const gap = j > 0 ? GAP : 0;
                    return (
                      <View
                        key={j}
                        style={{
                          height: Math.max(1, toPx(seg.value) - gap),
                          marginBottom: gap,
                          backgroundColor: seg.color,
                          borderTopLeftRadius: top ? 4 : 0,
                          borderTopRightRadius: top ? 4 : 0,
                        }}
                      />
                    );
                  })}
                </View>
              </Pressable>
            );
          })}
      </View>
      <View style={s.labels}>
        <View style={{ width: GUTTER }} />
        {columns.map((col, i) => (
          <Text key={col.key} style={[s.label, { width: slot }, i === selected && s.labelSelected]} numberOfLines={1}>
            {col.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

export interface Part {
  name: string;
  value: number;
  color: string;
}

/** Tall segmented bar: one whole split into parts, share printed inside each part. */
export function SplitBar({ parts }: { parts: Part[] }) {
  const c = usePalette();
  const s = styles(c);
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const visible = parts.filter((p) => p.value > 0);
  const label = parts.map((p) => `${p.name} ${total ? Math.round((p.value / total) * 100) : 0}%`).join(', ');

  return (
    <View>
      <View style={s.split} accessible accessibilityLabel={label}>
        {visible.map((p, i) => {
          const share = Math.round((p.value / total) * 100);
          return (
            <View
              key={p.name}
              style={[s.part, { flex: p.value, backgroundColor: p.color, marginLeft: i > 0 ? GAP : 0 }]}>
              {share >= 12 && <Text style={s.partText}>{share}%</Text>}
            </View>
          );
        })}
      </View>
      <Legend items={parts.map((p) => ({ name: `${p.name} · ${p.value}`, color: p.color }))} />
    </View>
  );
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  const c = usePalette();
  const s = styles(c);
  return (
    <View style={s.legend}>
      {items.map((it) => (
        <View key={it.name} style={s.legendItem}>
          <View style={[s.swatch, { backgroundColor: it.color }]} />
          <Text style={s.legendText}>{it.name}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    grid: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', height: 0 },
    tick: { width: GUTTER - 6, textAlign: 'right', marginRight: 6, fontFamily: roundedFont, fontSize: 11, color: c.muted, fontVariant: ['tabular-nums'] },
    gridLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: c.track },
    baseline: { backgroundColor: c.muted, opacity: 0.4 },
    slot: { height: '100%', alignItems: 'center', justifyContent: 'flex-end', borderRadius: 6 },
    slotSelected: { backgroundColor: c.track, opacity: 1 },
    labels: { flexDirection: 'row', marginTop: 6 },
    label: { textAlign: 'center', fontFamily: roundedFont, fontSize: 11, color: c.muted },
    labelSelected: { color: c.text, fontWeight: '700' },
    split: { flexDirection: 'row', height: 28 },
    part: { borderRadius: 4, justifyContent: 'center', paddingHorizontal: 8 },
    partText: { fontFamily: roundedFont, fontSize: 13, fontWeight: '700', color: '#fff' },
    legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 12 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swatch: { width: 10, height: 10, borderRadius: 3 },
    legendText: { fontFamily: roundedFont, fontSize: 13, color: c.text },
  });
