import type { SQLiteDatabase } from 'expo-sqlite';

export type SettingKey =
  | 'onboardedAt'
  /** Last known Plus status, so the UI doesn't flash "locked" while RevenueCat loads. */
  | 'plusCached'
  /** Development only: pretend to have Plus. */
  | 'devPlus'
  /** 'breast' | 'combo' | 'bottle' — which logging controls the home screen shows. */
  | 'feedingMode'
  /** 'ml' | 'oz' */
  | 'volumeUnit'
  /** JSON { amountMl, milk } — the bottle sheet starts from the last bottle. */
  | 'lastBottle'
  /** JSON ReminderSettings. Absent = off (reminders are opt-in). */
  | 'reminder';

/** Synchronous so screens can decide what to render on first frame (no flash). */
export function getSettingSync(db: SQLiteDatabase, key: SettingKey): string | null {
  return db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key)?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: SettingKey, value: string): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}

export function isOnboarded(db: SQLiteDatabase): boolean {
  return getSettingSync(db, 'onboardedAt') != null;
}

export function markOnboarded(db: SQLiteDatabase): Promise<void> {
  return setSetting(db, 'onboardedAt', String(Date.now()));
}

/** Plus as last known (RevenueCat result cached by PlusProvider), or simulated in development. */
export function hasPlusSync(db: SQLiteDatabase): boolean {
  return getSettingSync(db, 'plusCached') === '1' || (__DEV__ && getSettingSync(db, 'devPlus') === '1');
}
