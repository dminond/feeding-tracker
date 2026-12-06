// Pure feed logic, ported from the PWA (index.html). No React, no storage — easy to test.

export type Side = 'left' | 'right';

export interface Feed {
  id: string;
  babyId: string;
  side: Side;
  /** ms since epoch */
  startedAt: number;
  /** ms since epoch; null until a feed timer exists (future feature). */
  endedAt: number | null;
  createdAt: number;
  updatedAt: number;
  /** Soft delete: kept so sync can propagate deletions later. */
  deletedAt: number | null;
}

const MINUTE = 60_000;

export function otherSide(side: Side): Side {
  return side === 'left' ? 'right' : 'left';
}

export function startOfDay(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Feeds started since local midnight, oldest first. */
export function feedsToday(feeds: readonly Feed[], now: number): Feed[] {
  const midnight = startOfDay(now);
  return feeds.filter((f) => f.startedAt >= midnight);
}

/** "10:05pm" */
export function formatClock(ts: number): string {
  const d = new Date(ts);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h % 12 || 12}:${m}${h >= 12 ? 'pm' : 'am'}`;
}

/** "10/31 11:00pm" */
export function formatDateTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${formatClock(ts)}`;
}

/** "just now", "12m ago", "2h 5m ago", "1d 3h ago" */
export function formatAgo(ts: number, now: number): string {
  const mins = Math.floor((now - ts) / MINUTE);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  if (h < 24) return rem ? `${h}h ${rem}m ago` : `${h}h ago`;
  return `${Math.floor(h / 24)}d ${h % 24}h ago`;
}

/** Gap between two feeds: "+2h 15m", "+45m". */
export function formatGap(later: number, earlier: number): string {
  const mins = Math.round((later - earlier) / MINUTE);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `+${h ? `${h}h ` : ''}${m}m`;
}

/**
 * Clamp a new start time for the latest feed: no later than now, and at least
 * one minute after the previous feed so order is preserved.
 */
export function clampLastFeedTime(requested: number, previousStartedAt: number | null, now: number): number {
  const min = previousStartedAt != null ? previousStartedAt + MINUTE : 0;
  return Math.max(min, Math.min(now, requested));
}
