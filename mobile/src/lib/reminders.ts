// Feed reminders: optional (off by default), Plus only. Pure scheduling logic.

import { describeFeed, type Feed, formatClock, nextSide, type VolumeUnit } from './feeds';

export interface ReminderSettings {
  enabled: boolean;
  /** Minutes after the last feed *started*. */
  intervalMin: number;
  /** Skip reminders that would land overnight. */
  quietOvernight: boolean;
}

export const DEFAULT_REMINDER: ReminderSettings = { enabled: false, intervalMin: 180, quietOvernight: true };

export const INTERVAL_OPTIONS = [120, 150, 180, 240] as const;

/** Quiet window, local time: 10pm–7am. */
export const QUIET_START_HOUR = 22;
export const QUIET_END_HOUR = 7;

export function isQuietTime(ts: number): boolean {
  const h = new Date(ts).getHours();
  return h >= QUIET_START_HOUR || h < QUIET_END_HOUR;
}

/**
 * When to remind, or null for no reminder: disabled, no feeds yet, already past,
 * or (with quiet overnight) landing in the quiet window. We skip rather than
 * postpone to morning: by then the baby has almost certainly spoken up.
 */
export function reminderTime(lastFeedAt: number | undefined, settings: ReminderSettings, now: number): number | null {
  if (!settings.enabled || lastFeedAt == null) return null;
  const at = lastFeedAt + settings.intervalMin * 60_000;
  if (at <= now) return null;
  if (settings.quietOvernight && isQuietTime(at)) return null;
  return at;
}

/** "2h", "2½h", "3h" */
export function intervalLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 30 ? `${h}½h` : m ? `${h}h ${m}m` : `${h}h`;
}

/** "3 hours", "2½ hours" */
function intervalWords(min: number): string {
  const h = min / 60;
  if (Number.isInteger(h)) return `${h} hour${h === 1 ? '' : 's'}`;
  if (min % 60 === 30) return `${Math.floor(h)}½ hours`;
  return `${Math.floor(h)}h ${min % 60}m`;
}

export function reminderContent(
  last: Pick<Feed, 'kind' | 'side' | 'amountMl' | 'milk' | 'startedAt'>,
  lastBreast: Pick<Feed, 'side'> | undefined,
  intervalMin: number,
  unit: VolumeUnit,
  showNextSide: boolean,
): { title: string; body: string } {
  const next = showNextSide ? nextSide(lastBreast) : null;
  return {
    title: `It's been ${intervalWords(intervalMin)} since the last feed`,
    body: `Last: ${describeFeed(last, unit)} at ${formatClock(last.startedAt)}${next ? ` · Next side: ${next}` : ''}`,
  };
}
