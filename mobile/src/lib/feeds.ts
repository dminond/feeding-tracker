// Pure feed logic, ported from the PWA (index.html). No React, no storage — easy to test.

export type Side = 'left' | 'right';
export type FeedKind = 'breast' | 'bottle';
export type Milk = 'breast_milk' | 'formula';

export interface Feed {
  id: string;
  babyId: string;
  kind: FeedKind;
  /** Breast feeds only. */
  side: Side | null;
  /** Bottle feeds only. Stored in ml (REAL) whatever the display unit. */
  amountMl: number | null;
  /** Bottle feeds only; null if not recorded. */
  milk: Milk | null;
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

/** The side to suggest next, from the most recent breast feed (bottles don't change it). */
export function nextSide(lastBreast: Pick<Feed, 'side'> | undefined): Side | null {
  return lastBreast?.side ? otherSide(lastBreast.side) : null;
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

// --- Bottles ------------------------------------------------------------------

export type VolumeUnit = 'ml' | 'oz';

const ML_PER_OZ = 29.5735;

/** Countries that measure bottles in fluid ounces. */
const OZ_REGIONS = new Set(['US', 'LR', 'MM']);

/** Default unit from a locale tag like "en-US". */
export function defaultUnit(locale: string): VolumeUnit {
  const region = locale.split(/[-_]/).find((part, i) => i > 0 && /^[A-Z]{2}$/.test(part));
  return region && OZ_REGIONS.has(region) ? 'oz' : 'ml';
}

export function toMl(value: number, unit: VolumeUnit): number {
  return unit === 'oz' ? value * ML_PER_OZ : value;
}

/** Display value in `unit`: whole ml, or oz to the nearest half. */
export function fromMl(ml: number, unit: VolumeUnit): number {
  return unit === 'oz' ? Math.round((ml / ML_PER_OZ) * 2) / 2 : Math.round(ml);
}

/** "120 ml", "4 oz", "3.5 oz" */
export function formatAmount(ml: number, unit: VolumeUnit): string {
  return `${fromMl(ml, unit)} ${unit}`;
}

/** Quick-pick amounts for the bottle sheet, in display units. */
export const AMOUNT_PRESETS: Record<VolumeUnit, number[]> = {
  ml: [60, 90, 120, 150, 180],
  oz: [2, 3, 4, 5, 6],
};

/** Step for the − / + buttons, in display units. */
export const AMOUNT_STEP: Record<VolumeUnit, number> = { ml: 10, oz: 0.5 };

/** Sensible bounds, in display units. */
export const AMOUNT_RANGE: Record<VolumeUnit, { min: number; max: number }> = {
  ml: { min: 10, max: 400 },
  oz: { min: 0.5, max: 14 },
};

export function milkLabel(milk: Milk | null): string {
  return milk === 'formula' ? 'formula' : milk === 'breast_milk' ? 'breast milk' : '';
}

/** "left side" / "bottle · 120 ml formula" */
export function describeFeed(feed: Pick<Feed, 'kind' | 'side' | 'amountMl' | 'milk'>, unit: VolumeUnit): string {
  if (feed.kind === 'breast') return `${feed.side} side`;
  const parts = [feed.amountMl != null ? formatAmount(feed.amountMl, unit) : null, milkLabel(feed.milk) || null].filter(Boolean);
  return parts.length ? `bottle · ${parts.join(' ')}` : 'bottle';
}

/** Total bottle volume (ml) in a list of feeds. */
export function bottleTotalMl(feeds: readonly Pick<Feed, 'kind' | 'amountMl'>[]): number {
  return feeds.reduce((sum, f) => sum + (f.kind === 'bottle' && f.amountMl ? f.amountMl : 0), 0);
}
