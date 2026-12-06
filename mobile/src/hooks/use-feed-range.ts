import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import * as repo from '@/db/feeds-repo';
import type { Feed } from '@/lib/feeds';

interface FeedRange {
  loading: boolean;
  babyId: string | undefined;
  /** Feeds since `since`, oldest first. */
  feeds: Feed[];
  /** Feeds before `since` (not loaded). */
  olderCount: number;
  reload(): void;
}

/** Feeds from `since` (ms; 0 for all) to now. Reloads on focus and when `since` changes. */
export function useFeedRange(since: number): FeedRange {
  const db = useSQLiteContext();
  const [state, setState] = useState<Omit<FeedRange, 'reload' | 'loading'>>();
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const babyId = await repo.getCurrentBabyId(db);
      const [feeds, olderCount] = await Promise.all([repo.listFeeds(db, babyId, since), repo.countFeedsBefore(db, babyId, since)]);
      if (!cancelled) setState({ babyId, feeds, olderCount });
    })().catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [db, since, version]);

  useFocusEffect(reload);

  return { loading: !state, babyId: state?.babyId, feeds: state?.feeds ?? [], olderCount: state?.olderCount ?? 0, reload };
}
