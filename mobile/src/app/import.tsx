import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { OnboardingPage } from '@/components/onboarding-page';
import { getCurrentBabyId, importFeeds, newFeedsOnly } from '@/db/feeds-repo';
import { isOnboarded } from '@/db/settings';
import { rescheduleReminder } from '@/notifications/reminder';
import { formatDateTime } from '@/lib/feeds';
import { type ImportedFeed, parseTransfer } from '@/lib/transfer';
import { type Palette, roundedFont, usePalette } from '@/theme';

type Preview = { babyId: string; fresh: ImportedFeed[] };

function shortDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/**
 * Opened by the PWA's "Move to the app" link (feedingtracker://import?d=...)
 * or by pasting that link during onboarding.
 */
export default function Import() {
  const db = useSQLiteContext();
  const c = usePalette();
  const s = styles(c);
  const { d } = useLocalSearchParams<{ d?: string }>();
  const parsed = useMemo(() => (d ? parseTransfer(d) : null), [d]);
  const [preview, setPreview] = useState<Preview>();
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState<number>();

  useEffect(() => {
    if (!parsed?.ok) return;
    let cancelled = false;
    (async () => {
      const babyId = await getCurrentBabyId(db);
      const fresh = await newFeedsOnly(db, babyId, parsed.feeds);
      if (!cancelled) setPreview({ babyId, fresh });
    })().catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [db, parsed]);

  const leave = () => {
    // Finish onboarding if they came here mid-way; otherwise back to the tracker.
    const target = isOnboarded(db) ? '/' : '/onboarding/name';
    if (router.canDismiss()) router.dismissAll();
    router.replace(target);
  };

  const doImport = async () => {
    if (!preview) return;
    setImporting(true);
    try {
      const count = await importFeeds(db, preview.babyId, preview.fresh);
      rescheduleReminder(db);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setImported(count);
    } finally {
      setImporting(false);
    }
  };

  // --- Error: missing or unreadable link ---
  if (!parsed || !parsed.ok) {
    return (
      <OnboardingPage
        hero="🤔"
        title="That link didn't work"
        body={parsed && !parsed.ok ? parsed.error : 'No feeds were included in this link.'}
        footer={<Button title="Go back" onPress={leave} />}
      />
    );
  }

  // --- Done ---
  if (imported != null) {
    return (
      <OnboardingPage
        hero="🎉"
        title="All moved over!"
        body={
          imported > 0
            ? `${plural(imported, 'feed')} are now in the app. You can remove the web app from your home screen whenever you like.`
            : 'Everything was already here, so nothing changed.'
        }
        footer={<Button title="Continue" onPress={leave} />}
      />
    );
  }

  // --- Preview ---
  const all = parsed.feeds;
  const fresh = preview?.fresh ?? [];
  const skipped = all.length - fresh.length;
  const last = all.at(-1);

  return (
    <OnboardingPage
      hero="📦"
      title={preview && fresh.length === 0 ? "You're all set" : `Bring over ${plural(fresh.length || all.length, 'feed')}?`}
      body={
        all.length === 0
          ? 'This link has no feeds in it.'
          : preview && fresh.length === 0
            ? 'These feeds are already in the app.'
            : 'From your web app history. Nothing is deleted there.'
      }
      footer={
        <>
          {fresh.length > 0 && <Button title="Import feeds" loading={importing || !preview} onPress={doImport} />}
          <Button title={fresh.length > 0 ? 'Not now' : 'Continue'} variant={fresh.length > 0 ? 'text' : 'primary'} onPress={leave} />
        </>
      }>
      {all.length > 0 && last && (
        <View style={s.card}>
          <Row c={c} label="Dates" value={`${shortDate(all[0].startedAt)} – ${shortDate(last.startedAt)}`} />
          <Row c={c} label="Last feed" value={`${formatDateTime(last.startedAt)}, ${last.side}`} />
          {skipped > 0 && preview && <Row c={c} label="Already here" value={`${plural(skipped, 'feed')} (skipped)`} />}
        </View>
      )}
    </OnboardingPage>
  );
}

function Row({ c, label, value }: { c: Palette; label: string; value: string }) {
  const s = styles(c);
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.card,
      borderRadius: 20,
      paddingHorizontal: 18,
      paddingVertical: 6,
      shadowColor: c.shadow,
      shadowOpacity: 1,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.track,
    },
    rowLabel: { fontFamily: roundedFont, fontSize: 16, color: c.muted },
    rowValue: { fontFamily: roundedFont, fontSize: 16, fontWeight: '600', color: c.text },
  });
