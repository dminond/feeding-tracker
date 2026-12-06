import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import * as repo from '@/db/feeds-repo';
import { rescheduleReminder } from '@/notifications/reminder';
import { type Feed, type Milk, type Side, startOfDay } from '@/lib/feeds';
import { useNow } from './use-now';

interface Snapshot {
  babyId: string;
  babyName: string;
  last: Feed | undefined;
  /** Most recent breast feed (for the next-side suggestion). */
  lastBreast: Feed | undefined;
  /** Today's feeds (since local midnight), oldest first. */
  today: Feed[];
}

export interface FeedsState {
  loading: boolean;
  babyName: string;
  last: Feed | undefined;
  lastBreast: Feed | undefined;
  today: Feed[];
  log(side: Side): Promise<void>;
  logBottle(amountMl: number | null, milk: Milk | null): Promise<void>;
  undoLast(): Promise<void>;
  setLastTime(ts: number): Promise<void>;
}

async function loadSnapshot(db: SQLiteDatabase, since: number): Promise<Snapshot> {
  const baby = await repo.getCurrentBaby(db);
  const [lastRows, lastBreast, today] = await Promise.all([
    repo.getLastFeeds(db, baby.id, 1),
    repo.getLastBreastFeed(db, baby.id),
    repo.listFeeds(db, baby.id, since),
  ]);
  return { babyId: baby.id, babyName: baby.name, last: lastRows[0], lastBreast, today };
}

export function useFeeds(): FeedsState {
  const db = useSQLiteContext();
  const midnight = startOfDay(useNow());
  const [snapshot, setSnapshot] = useState<Snapshot>();
  // Bumped after every write to trigger a reload.
  const [version, setVersion] = useState(0);

  // Reload after writes and when the day rolls over at midnight.
  useEffect(() => {
    let cancelled = false;
    loadSnapshot(db, midnight)
      .then((s) => {
        if (!cancelled) setSnapshot(s);
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [db, midnight, version]);

  // Reload when returning to this screen (e.g. after importing feeds).
  useFocusEffect(
    useCallback(() => {
      setVersion((v) => v + 1);
    }, []),
  );

  const write = useCallback(
    async (fn: (s: Snapshot) => Promise<unknown>) => {
      if (!snapshot) return;
      await fn(snapshot);
      setVersion((v) => v + 1);
      rescheduleReminder(db);
    },
    [db, snapshot],
  );

  const log = useCallback((side: Side) => write((s) => repo.addFeed(db, s.babyId, { kind: 'breast', side })), [db, write]);
  const logBottle = useCallback(
    (amountMl: number | null, milk: Milk | null) => write((s) => repo.addFeed(db, s.babyId, { kind: 'bottle', amountMl, milk })),
    [db, write],
  );
  const undoLast = useCallback(() => write((s) => (s.last ? repo.deleteFeed(db, s.last.id) : Promise.resolve())), [db, write]);
  const setLastTime = useCallback((ts: number) => write((s) => repo.setLastFeedTime(db, s.babyId, ts)), [db, write]);

  return {
    loading: !snapshot,
    babyName: snapshot?.babyName ?? '',
    last: snapshot?.last,
    lastBreast: snapshot?.lastBreast,
    today: snapshot?.today ?? [],
    log,
    logBottle,
    undoLast,
    setLastTime,
  };
}
