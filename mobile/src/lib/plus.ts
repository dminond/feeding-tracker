// Feeding Tracker Plus: what's in it and how packages are presented.
// Pure (no RevenueCat import) so it can be unit-tested.

/** RevenueCat entitlement identifier. Must match the dashboard. */
export const ENTITLEMENT_ID = 'plus';

/** Free users can see this many days of history; all history is always stored. */
export const FREE_HISTORY_DAYS = 7;

export type PlusFeatureId = 'widgets' | 'reminders' | 'history' | 'export' | 'sync' | 'twins';

export interface PlusFeature {
  id: PlusFeatureId;
  emoji: string;
  title: string;
  subtitle: string;
  comingSoon?: boolean;
}

export const PLUS_FEATURES: PlusFeature[] = [
  { id: 'widgets', emoji: '📱', title: 'Home & lock screen widgets', subtitle: 'See the last side at a glance, without opening the app' },
  { id: 'reminders', emoji: '⏰', title: 'Feed reminders', subtitle: "Optional nudges when it's been a while (off unless you want them)" },
  { id: 'history', emoji: '📊', title: 'Full history & stats', subtitle: 'Every feed, plus patterns across the week' },
  { id: 'export', emoji: '📄', title: 'Export for your pediatrician', subtitle: 'Share a clean summary as PDF or CSV' },
  { id: 'sync', emoji: '👫', title: 'Partner sync', subtitle: 'Both parents, one up-to-date log', comingSoon: true },
  { id: 'twins', emoji: '👶', title: 'Twins & siblings', subtitle: 'Track more than one baby', comingSoon: true },
];

/** Features in display order, with the one that led here (if any) first. */
export function featuresFor(highlight?: string): PlusFeature[] {
  const first = PLUS_FEATURES.find((f) => f.id === highlight);
  return first ? [first, ...PLUS_FEATURES.filter((f) => f !== first)] : PLUS_FEATURES;
}

// --- Package presentation ---------------------------------------------------

/** The subset of RevenueCat's PurchasesPackage we use. */
export interface PackageLike {
  identifier: string;
  packageType: string; // 'ANNUAL' | 'MONTHLY' | 'LIFETIME' | ...
  product: {
    /** Store product id, used for trial eligibility. */
    identifier: string;
    priceString: string;
    pricePerMonthString: string | null;
    introPrice: { price: number; periodUnit: string; periodNumberOfUnits: number } | null;
  };
}

export interface PackageDisplay {
  title: string;
  badge: string | null;
  priceLine: string;
  detail: string | null;
  cta: string;
  finePrint: string;
}

const PERIOD_NAMES: Record<string, string> = { ANNUAL: 'year', SIX_MONTH: '6 months', THREE_MONTH: '3 months', MONTHLY: 'month', WEEKLY: 'week' };
const TITLES: Record<string, string> = { ANNUAL: 'Yearly', SIX_MONTH: '6 months', THREE_MONTH: '3 months', MONTHLY: 'Monthly', WEEKLY: 'Weekly', LIFETIME: 'Lifetime' };

export interface Trial {
  /** "7-day" — for "Start 7-day free trial" */
  adjective: string;
  /** "7 days" / "1 week" — for "Free for 7 days" */
  duration: string;
}

/** The free trial on an intro price, or null if there isn't a free one. */
export function freeTrial(intro: PackageLike['product']['introPrice']): Trial | null {
  if (!intro || intro.price !== 0 || intro.periodNumberOfUnits < 1) return null;
  const n = intro.periodNumberOfUnits;
  const unit = intro.periodUnit.toLowerCase().replace(/s$/, '');
  return { adjective: `${n}-${unit}`, duration: `${n} ${unit}${n === 1 ? '' : 's'}` };
}

const RENEWAL = 'Renews automatically. Cancel anytime in your store settings at least 24 hours before it renews.';

/**
 * How to show a package on the paywall. `trialEligible` is false when the store
 * says the user already used their trial (iOS); null/undefined means unknown,
 * which we treat as eligible (Google Play only offers the trial to eligible users).
 */
export function describePackage(pkg: PackageLike, trialEligible?: boolean | null): PackageDisplay {
  const { priceString, pricePerMonthString, introPrice } = pkg.product;

  if (pkg.packageType === 'LIFETIME') {
    return {
      title: 'Lifetime',
      badge: null,
      priceLine: `${priceString} once`,
      detail: 'Pay once, yours forever',
      cta: 'Unlock Plus forever',
      finePrint: `One-time purchase of ${priceString}. No subscription.`,
    };
  }

  const period = PERIOD_NAMES[pkg.packageType] ?? 'period';
  const trial = trialEligible === false ? null : freeTrial(introPrice);
  const price = `${priceString}/${period}`;

  return {
    title: TITLES[pkg.packageType] ?? pkg.identifier,
    badge: trial ? `${trial.duration} free` : pkg.packageType === 'ANNUAL' ? 'Best value' : null,
    priceLine: price,
    detail: pkg.packageType !== 'MONTHLY' && pricePerMonthString ? `just ${pricePerMonthString}/month` : null,
    cta: trial ? `Start ${trial.adjective} free trial` : 'Subscribe',
    finePrint: trial ? `Free for ${trial.duration}, then ${price}. ${RENEWAL}` : `${price}. ${RENEWAL}`,
  };
}

/** Annual first, then other subscriptions, lifetime last. */
export function sortPackages<T extends PackageLike>(pkgs: T[]): T[] {
  const rank = (p: PackageLike) => (p.packageType === 'ANNUAL' ? 0 : p.packageType === 'LIFETIME' ? 2 : 1);
  return [...pkgs].sort((a, b) => rank(a) - rank(b));
}

/** Shown in development when RevenueCat isn't configured yet. Not real prices. */
export const SAMPLE_PACKAGES: PackageLike[] = [
  {
    identifier: '$rc_annual',
    packageType: 'ANNUAL',
    product: { identifier: 'plus_annual', priceString: '$19.99', pricePerMonthString: '$1.67', introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 } },
  },
  {
    identifier: '$rc_lifetime',
    packageType: 'LIFETIME',
    product: { identifier: 'plus_lifetime', priceString: '$39.99', pricePerMonthString: null, introPrice: null },
  },
];
