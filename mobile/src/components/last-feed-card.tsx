import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { describeFeed, type Feed, formatAgo, formatDateTime, type VolumeUnit } from '@/lib/feeds';
import { type Palette, roundedFont, usePalette } from '@/theme';

const CHIPS = [
  { label: '−5m', min: -5 },
  { label: '−15m', min: -15 },
  { label: '−30m', min: -30 },
  { label: '−1h', min: -60 },
  { label: '+5m', min: 5 },
];

interface Props {
  last: Feed | undefined;
  now: number;
  unit: VolumeUnit;
  /** Shown before any feed is logged. */
  emptyText: string;
  /** Show the undo button (for a few seconds after logging a feed). */
  showUndo: boolean;
  onUndo(): void;
  onSetTime(ts: number): void;
}

export function LastFeedCard({ last, now, unit, emptyText, showUndo, onUndo, onSetTime }: Props) {
  const c = usePalette();
  const s = styles(c);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const adjusting = adjustOpen && !!last;

  const openAndroidPicker = () => {
    if (!last) return;
    // Android has no combined date+time dialog: pick the date, then the time.
    DateTimePickerAndroid.open({
      value: new Date(last.startedAt),
      mode: 'date',
      maximumDate: new Date(),
      onValueChange: (_e, date) =>
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          onValueChange: (_e2, time) => onSetTime(time.getTime()),
        }),
    });
  };

  return (
    <View style={s.card} accessibilityLiveRegion="polite">
      <Text style={s.label}>LAST FEED</Text>
      <Text style={s.last}>{last ? `${formatDateTime(last.startedAt)}, ${describeFeed(last, unit)}` : emptyText}</Text>
      {last && <Text style={s.ago}>{formatAgo(last.startedAt, now)}</Text>}

      {showUndo && last && (
        <Pressable
          style={s.undo}
          onPress={onUndo}
          accessibilityRole="button">
          <Text style={s.undoText}>↩︎ Undo</Text>
        </Pressable>
      )}

      {last && !adjusting && (
        <Pressable onPress={() => setAdjustOpen(true)} style={s.adjustLink} accessibilityRole="button">
          <Text style={s.adjustLinkText}>Adjust time</Text>
        </Pressable>
      )}

      {last && adjusting && (
        <View style={s.adjust}>
          <View style={s.chips}>
            {CHIPS.map((chip) => (
              <Pressable
                key={chip.min}
                style={({ pressed }) => [s.chip, pressed && { transform: [{ scale: 0.95 }] }]}
                onPress={() => onSetTime(last.startedAt + chip.min * 60_000)}>
                <Text style={s.chipText}>{chip.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.exact}>
            <Text style={s.exactLabel}>Exact time</Text>
            {Platform.OS === 'ios' ? (
              <DateTimePicker
                value={new Date(last.startedAt)}
                mode="datetime"
                maximumDate={new Date(now)}
                onValueChange={(_e, date) => onSetTime(date.getTime())}
              />
            ) : (
              <Pressable style={s.chip} onPress={openAndroidPicker}>
                <Text style={[s.chipText, { paddingHorizontal: 12 }]}>{formatDateTime(last.startedAt)}</Text>
              </Pressable>
            )}
          </View>
          <Pressable style={s.done} onPress={() => setAdjustOpen(false)} accessibilityRole="button">
            <Text style={s.doneText}>Done</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    card: {
      marginTop: 32,
      backgroundColor: c.card,
      borderRadius: 24,
      paddingVertical: 22,
      paddingHorizontal: 20,
      alignItems: 'center',
      shadowColor: c.shadow,
      shadowOpacity: 1,
      shadowRadius: 15,
      shadowOffset: { width: 0, height: 10 },
      elevation: 4,
    },
    label: { fontFamily: roundedFont, fontSize: 13, letterSpacing: 1, color: c.muted },
    last: { fontFamily: roundedFont, fontSize: 21, fontWeight: '600', color: c.text, marginTop: 6, textAlign: 'center' },
    ago: { fontFamily: roundedFont, fontSize: 16, color: c.muted, marginTop: 6 },
    undo: {
      position: 'absolute',
      top: 12,
      right: 12,
      backgroundColor: c.track,
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 999,
    },
    undoText: { fontFamily: roundedFont, fontSize: 14, fontWeight: '600', color: c.text },
    adjustLink: { marginTop: 10, paddingVertical: 6, paddingHorizontal: 10 },
    adjustLinkText: { fontFamily: roundedFont, fontSize: 15, color: c.muted, textDecorationLine: 'underline' },
    adjust: {
      alignSelf: 'stretch',
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.track,
    },
    chips: { flexDirection: 'row', gap: 6 },
    chip: { flex: 1, backgroundColor: c.track, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
    chipText: { fontFamily: roundedFont, fontSize: 14, fontWeight: '600', color: c.text },
    exact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 12 },
    exactLabel: { fontFamily: roundedFont, fontSize: 15, color: c.muted },
    done: { marginTop: 12, backgroundColor: c.text, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
    doneText: { fontFamily: roundedFont, fontSize: 14, fontWeight: '600', color: c.bg },
  });
