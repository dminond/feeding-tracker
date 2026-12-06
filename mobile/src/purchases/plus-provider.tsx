import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import Purchases, {
  type CustomerInfo,
  INTRO_ELIGIBILITY_STATUS,
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type PurchasesError,
  type PurchasesPackage,
} from 'react-native-purchases';

import { getSettingSync, setSetting } from '@/db/settings';
import { rescheduleReminder } from '@/notifications/reminder';
import { ENTITLEMENT_ID, type PlusFeatureId, sortPackages } from '@/lib/plus';

/**
 * RevenueCat public SDK keys (safe to ship in the app). Set them in `.env`
 * (see `.env.example`) or as EAS environment variables.
 */
const API_KEY = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
});

export type PurchaseOutcome = 'purchased' | 'cancelled' | 'pending';

export interface PaywallOffer {
  packages: PurchasesPackage[];
  /** productIdentifier → trial eligibility (iOS only; Android leaves this empty). */
  trialEligible: Record<string, boolean>;
}

interface PlusContextValue {
  /** True if the user has Plus (or, in development, is simulating it). */
  isPlus: boolean;
  /** False when no RevenueCat key is set: the paywall shows sample prices. */
  configured: boolean;
  /** Where to manage the subscription (null for lifetime or unknown). */
  managementURL: string | null;
  /** Lifetime purchase vs subscription, for the Settings label. */
  isLifetime: boolean;
  loadOffer(): Promise<PaywallOffer>;
  purchase(pkg: PurchasesPackage): Promise<PurchaseOutcome>;
  /** Returns whether Plus is active after restoring. */
  restore(): Promise<boolean>;
  /** Development only. */
  devPlus: boolean;
  setDevPlus(on: boolean): void;
}

const PlusContext = createContext<PlusContextValue | null>(null);

let configuredOnce = false;

function hasPlus(info: CustomerInfo | null): boolean {
  return info?.entitlements.active[ENTITLEMENT_ID] != null;
}

export function PlusProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const configured = !!API_KEY;
  const [info, setInfo] = useState<CustomerInfo | null>(null);
  // Until RevenueCat answers, trust the last known status.
  const [cachedPlus] = useState(() => getSettingSync(db, 'plusCached') === '1');
  const [devPlus, setDevPlusState] = useState(() => __DEV__ && getSettingSync(db, 'devPlus') === '1');

  useEffect(() => {
    if (!API_KEY) return;
    if (!configuredOnce) {
      if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.DEBUG).catch(() => {});
      // Anonymous RevenueCat user: no account needed. Restore links purchases across devices.
      Purchases.configure({ apiKey: API_KEY });
      configuredOnce = true;
    }
    const onUpdate = (next: CustomerInfo) => setInfo(next);
    Purchases.addCustomerInfoUpdateListener(onUpdate);
    Purchases.getCustomerInfo().then(onUpdate).catch(console.warn);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(onUpdate);
    };
  }, []);

  // Remember the latest real status for the next cold start.
  useEffect(() => {
    if (!info) return;
    // Then re-check reminders: they stop if Plus lapses and resume if it's restored.
    setSetting(db, 'plusCached', hasPlus(info) ? '1' : '0')
      .then(() => rescheduleReminder(db))
      .catch(console.warn);
  }, [db, info]);

  const realPlus = info ? hasPlus(info) : cachedPlus;
  const entitlement = info?.entitlements.active[ENTITLEMENT_ID];

  const setDevPlus = useCallback(
    (on: boolean) => {
      if (!__DEV__) return;
      setDevPlusState(on);
      setSetting(db, 'devPlus', on ? '1' : '0')
        .then(() => rescheduleReminder(db))
        .catch(console.warn);
    },
    [db],
  );

  const loadOffer = useCallback(async (): Promise<PaywallOffer> => {
    if (!API_KEY) return { packages: [], trialEligible: {} };
    const offerings = await Purchases.getOfferings();
    const packages = sortPackages(offerings.current?.availablePackages ?? []);
    const trialEligible: Record<string, boolean> = {};
    if (Platform.OS === 'ios' && packages.length) {
      const ids = packages.map((p) => p.product.identifier);
      const result = await Purchases.checkTrialOrIntroductoryPriceEligibility(ids).catch(() => ({}));
      for (const [id, e] of Object.entries(result)) {
        if (e.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE) trialEligible[id] = true;
        if (e.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE) trialEligible[id] = false;
      }
    }
    return { packages, trialEligible };
  }, []);

  const purchase = useCallback(async (pkg: PurchasesPackage): Promise<PurchaseOutcome> => {
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      setInfo(customerInfo);
      return hasPlus(customerInfo) ? 'purchased' : 'pending';
    } catch (e) {
      const err = e as PurchasesError;
      if (err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
      if (err.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'pending';
      throw new Error(err.message || 'The purchase could not be completed.');
    }
  }, []);

  const restore = useCallback(async () => {
    if (!API_KEY) return false;
    const restored = await Purchases.restorePurchases();
    setInfo(restored);
    return hasPlus(restored);
  }, []);

  const value = useMemo<PlusContextValue>(
    () => ({
      isPlus: realPlus || devPlus,
      configured,
      managementURL: info?.managementURL ?? null,
      isLifetime: !!entitlement && entitlement.expirationDate == null,
      loadOffer,
      purchase,
      restore,
      devPlus,
      setDevPlus,
    }),
    [realPlus, devPlus, configured, info, entitlement, loadOffer, purchase, restore, setDevPlus],
  );

  return <PlusContext.Provider value={value}>{children}</PlusContext.Provider>;
}

export function usePlus(): PlusContextValue {
  const ctx = useContext(PlusContext);
  if (!ctx) throw new Error('usePlus must be used inside <PlusProvider>');
  return ctx;
}

/**
 * Gate a Plus feature: runs `action` for Plus users, otherwise opens the paywall
 * leading with that feature.
 *
 *   const gate = usePlusGate();
 *   <Button onPress={() => gate('export', exportCsv)} />
 */
export function usePlusGate() {
  const { isPlus } = usePlus();
  return useCallback(
    (feature: PlusFeatureId, action: () => void) => {
      if (isPlus) action();
      else router.push({ pathname: '/paywall', params: { feature } });
    },
    [isPlus],
  );
}
