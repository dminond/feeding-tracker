// History grouping and stats. Pure, so it's unit-tested.

import { type Feed, startOfDay } from './feeds';

type StatFeed = Pick<Feed, 'kind' | 'side' | 'amountMl' | 'startedAt'>;

/** Midnight `n` calendar days before the day containing `ts` (DST-safe). */
export function daysBefore(ts: number, n: number): number {
  const d = new Date(startOfDay(ts));
  d.setDate(d.getDate() - n);
  return d.getTime();
}

export interface DayGroup<F> {
  dayStart: number;
  /** Newest first. */
  feeds: F[];
}

/** Group feeds by local day, newest day first and newest feed first. */
export function groupByDay<F extends Pick<Feed, 'startedAt'>>(feeds: readonly F[]): DayGroup<F>[] {
  const sorted = [...feeds].sort((a, b) => b.startedAt - a.startedAt);
  const groups: DayGroup<F>[] = [];
  for (const f of sorted) {
    const day = startOfDay(f.startedAt);
    const last = groups.at(-1);
    if (last && last.dayStart === day) last.feeds.push(f);
    else groups.push({ dayStart: day, feeds: [f] });
  }
  return groups;
}

/** "Today", "Yesterday", or "Mon, Dec 1". */
export function dayLabel(dayStart: number, now: number): string {
  const today = startOfDay(now);
  if (dayStart === today) return 'Today';
  if (dayStart === daysBefore(now, 1)) return 'Yesterday';
  return new Date(dayStart).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "Mon" / "1" style short label for chart axes. */
export function shortDayLabel(dayStart: number, rangeDays: number): string {
  const d = new Date(dayStart);
  return rangeDays <= 7 ? d.toLocaleDateString(undefined, { weekday: 'narrow' }) : String(d.getDate());
}

export interface DayStats {
  dayStart: number;
  breast: number;
  bottle: number;
  bottleMl: number;
}

export interface Stats {
  days: DayStats[];
  totalFeeds: number;
  /** Average over days that have at least one feed (so a partial first day doesn't skew it). */
  avgFeedsPerDay: number | null;
  /** Median time between consecutive feeds, ms. Median resists the long overnight gap. */
  typicalGapMs: number | null;
  left: number;
  right: number;
  /** Average bottle volume over days with a bottle; null if no bottles. */
  avgBottleMlPerDay: number | null;
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Stats for the last `rangeDays` calendar days, including today. */
export function computeStats(feeds: readonly StatFeed[], rangeDays: number, now: number): Stats {
  const start = daysBefore(now, rangeDays - 1);
  const inRange = feeds.filter((f) => f.startedAt >= start && f.startedAt <= now).sort((a, b) => a.startedAt - b.startedAt);

  const days: DayStats[] = Array.from({ length: rangeDays }, (_, i) => ({
    dayStart: daysBefore(now, rangeDays - 1 - i),
    breast: 0,
    bottle: 0,
    bottleMl: 0,
  }));
  const byDay = new Map(days.map((d) => [d.dayStart, d]));

  let left = 0;
  let right = 0;
  for (const f of inRange) {
    const day = byDay.get(startOfDay(f.startedAt));
    if (!day) continue;
    if (f.kind === 'bottle') {
      day.bottle++;
      day.bottleMl += f.amountMl ?? 0;
    } else {
      day.breast++;
      if (f.side === 'left') left++;
      if (f.side === 'right') right++;
    }
  }

  const activeDays = days.filter((d) => d.breast + d.bottle > 0);
  const bottleDays = days.filter((d) => d.bottleMl > 0);
  const gaps = inRange.slice(1).map((f, i) => f.startedAt - inRange[i].startedAt);

  return {
    days,
    totalFeeds: inRange.length,
    avgFeedsPerDay: activeDays.length ? inRange.length / activeDays.length : null,
    typicalGapMs: median(gaps),
    left,
    right,
    avgBottleMlPerDay: bottleDays.length ? bottleDays.reduce((s, d) => s + d.bottleMl, 0) / bottleDays.length : null,
  };
}

/** "2h 45m", "50m" */
export function formatDuration(ms: number): string {
  const mins = Math.round(ms / 60_000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** A "nice" axis maximum (1, 2, 5 × 10^n) at or above `value`, and tick values. */
export function niceScale(value: number, maxTicks = 4): { max: number; ticks: number[] } {
  if (value <= 0) return { max: 1, ticks: [0, 1] };
  const rough = value / maxTicks;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 10 * pow;
  const max = Math.ceil(value / step) * step;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => +(i * step).toFixed(10));
  return { max, ticks };
}
