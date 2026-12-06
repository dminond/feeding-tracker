import { useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';

import { getSettingSync, setSetting } from '@/db/settings';
import { defaultUnit, type Milk, toMl, type VolumeUnit } from '@/lib/feeds';
import type { ReminderSettings } from '@/lib/reminders';
import { readReminderSettings, rescheduleReminder } from '@/notifications/reminder';

/** Which logging controls the home screen shows. */
export type FeedingMode = 'breast' | 'combo' | 'bottle';

export interface LastBottle {
  amountMl: number;
  milk: Milk | null;
}

interface Prefs {
  mode: FeedingMode;
  unit: VolumeUnit;
  /** Starting point for the bottle sheet. */
  lastBottle: LastBottle;
  setMode(mode: FeedingMode): void;
  setUnit(unit: VolumeUnit): void;
  setLastBottle(b: LastBottle): void;
  /** Optional feed reminders (Plus); off unless the user turns them on. */
  reminder: ReminderSettings;
  setReminder(r: ReminderSettings): void;
}

const PrefsContext = createContext<Prefs | null>(null);

function deviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return 'en';
  }
}

function parseLastBottle(raw: string | null, unit: VolumeUnit): LastBottle {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v && typeof v.amountMl === 'number' && v.amountMl > 0) return { amountMl: v.amountMl, milk: v.milk ?? null };
  } catch {}
  return { amountMl: toMl(unit === 'oz' ? 3 : 90, unit), milk: null };
}

/** App-wide preferences, read synchronously at startup and persisted in the settings table. */
export function PrefsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  // Existing installs (before feeding modes) default to combo so the bottle button is discoverable.
  const [mode, setModeState] = useState<FeedingMode>(() => (getSettingSync(db, 'feedingMode') as FeedingMode | null) ?? 'combo');
  const [unit, setUnitState] = useState<VolumeUnit>(
    () => (getSettingSync(db, 'volumeUnit') as VolumeUnit | null) ?? defaultUnit(deviceLocale()),
  );
  const [reminder, setReminderState] = useState<ReminderSettings>(() => readReminderSettings(db));
  const [lastBottle, setLastBottleState] = useState<LastBottle>(() => parseLastBottle(getSettingSync(db, 'lastBottle'), unit));

  const setMode = useCallback(
    (m: FeedingMode) => {
      setModeState(m);
      setSetting(db, 'feedingMode', m)
        .then(() => rescheduleReminder(db))
        .catch(console.warn);
    },
    [db],
  );
  const setUnit = useCallback(
    (u: VolumeUnit) => {
      setUnitState(u);
      setSetting(db, 'volumeUnit', u)
        .then(() => rescheduleReminder(db))
        .catch(console.warn);
    },
    [db],
  );
  const setLastBottle = useCallback(
    (b: LastBottle) => {
      setLastBottleState(b);
      setSetting(db, 'lastBottle', JSON.stringify(b)).catch(console.warn);
    },
    [db],
  );

  const setReminder = useCallback(
    (r: ReminderSettings) => {
      setReminderState(r);
      setSetting(db, 'reminder', JSON.stringify(r))
        .then(() => rescheduleReminder(db))
        .catch(console.warn);
    },
    [db],
  );

  const value = useMemo(
    () => ({ mode, unit, lastBottle, setMode, setUnit, setLastBottle, reminder, setReminder }),
    [mode, unit, lastBottle, setMode, setUnit, setLastBottle, reminder, setReminder],
  );
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used inside <PrefsProvider>');
  return ctx;
}
