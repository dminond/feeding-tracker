import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { getCurrentBabyId, getLastBreastFeed, getLastFeeds } from '@/db/feeds-repo';
import { getSettingSync, hasPlusSync } from '@/db/settings';
import { defaultUnit, type VolumeUnit } from '@/lib/feeds';
import { DEFAULT_REMINDER, reminderContent, type ReminderSettings, reminderTime } from '@/lib/reminders';

const REMINDER_ID = 'feed-reminder';
const CHANNEL_ID = 'reminders';

export function readReminderSettings(db: SQLiteDatabase): ReminderSettings {
  try {
    const raw = getSettingSync(db, 'reminder');
    return raw ? { ...DEFAULT_REMINDER, ...JSON.parse(raw) } : DEFAULT_REMINDER;
  } catch {
    return DEFAULT_REMINDER;
  }
}

/** Call once at startup: how notifications behave while the app is open, and the Android channel. */
export function setupNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Feed reminders',
      description: 'Optional nudges when it has been a while since the last feed',
      importance: AndroidImportance.DEFAULT,
    }).catch(console.warn);
  }
}

/** Ask for permission only when the user turns reminders on. Returns whether we may notify. */
export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } });
  return asked.granted;
}

/**
 * Replace the pending reminder to match the current state. Call after anything that
 * changes the last feed, the reminder settings or Plus status. Cheap and idempotent.
 */
export async function rescheduleReminder(db: SQLiteDatabase): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
    const settings = readReminderSettings(db);
    if (!settings.enabled || !hasPlusSync(db)) return;

    const babyId = await getCurrentBabyId(db);
    const [lastRows, lastBreast] = await Promise.all([getLastFeeds(db, babyId, 1), getLastBreastFeed(db, babyId)]);
    const last = lastRows[0];
    const at = reminderTime(last?.startedAt, settings, Date.now());
    if (!last || at == null) return;

    const unit = (getSettingSync(db, 'volumeUnit') as VolumeUnit | null) ?? defaultUnit(Intl.DateTimeFormat().resolvedOptions().locale);
    const showNextSide = getSettingSync(db, 'feedingMode') !== 'bottle';
    const content = reminderContent(last, lastBreast, settings.intervalMin, unit, showNextSide);

    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: { ...content, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL_ID },
    });
  } catch (e) {
    console.warn('Could not schedule reminder', e);
  }
}
