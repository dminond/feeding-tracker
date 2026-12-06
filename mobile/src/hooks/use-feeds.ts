import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import * as repo from '@/db/feeds-repo';
import { type Feed, type Side, startOfDay } from '@/lib/feeds';
import { useNow } from './use-now';

interface Snapshot {
  babyId: string;
  last: Feed | undefined;
  /** Today's feeds (since local midnight), oldest first. */
  today: Feed[];
}

export interface FeedsState {
  loading: boolean;
  last: Feed | undefined;
  today: Feed[];
  log(side: Side): Promise<void>;
  undoLast(): Promise<void>;
  setLastTime(ts: number): Promise<void>;
}

async function loadSnapshot(db: SQLiteDatabase, since: number): Promise<Snapshot> {
  const babyId = await repo.getCurrentBabyId(db);
  const [lastRows, today] = await Promise.all([repo.getLastFeeds(db, babyId, 1), repo.listFeeds(db, babyId, since)]);
  return { babyId, last: lastRows[0], today };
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

  const write = useCallback(
    async (fn: (s: Snapshot) => Promise<unknown>) => {
      if (!snapshot) return;
      await fn(snapshot);
      setVersion((v) => v + 1);
    },
    [snapshot],
  );

  const log = useCallback((side: Side) => write((s) => repo.addFeed(db, s.babyId, side)), [db, write]);
  const undoLast = useCallback(() => write((s) => (s.last ? repo.deleteFeed(db, s.last.id) : Promise.resolve())), [db, write]);
  const setLastTime = useCallback((ts: number) => write((s) => repo.setLastFeedTime(db, s.babyId, ts)), [db, write]);

  return {
    loading: !snapshot,
    last: snapshot?.last,
    today: snapshot?.today ?? [],
    log,
    undoLast,
    setLastTime,
  };
}
