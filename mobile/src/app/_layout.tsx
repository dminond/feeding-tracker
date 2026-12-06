import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { DATABASE_NAME, databaseDirectory, migrate } from '@/db/database';
import { PrefsProvider } from '@/hooks/prefs';
import { setupNotifications } from '@/notifications/reminder';
import { PlusProvider } from '@/purchases/plus-provider';
import { roundedFont, usePalette } from '@/theme';

setupNotifications();

export default function RootLayout() {
  const c = usePalette();
  const header = {
    headerShown: true,
    headerStyle: { backgroundColor: c.bg },
    headerTintColor: c.text,
    headerTitleStyle: { fontFamily: roundedFont },
    headerShadowVisible: false,
  } as const;
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} directory={databaseDirectory()} onInit={migrate}>
      <PrefsProvider>
      <PlusProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          {/* Opened by feedingtracker://import?d=... from the web app. */}
          <Stack.Screen name="import" options={{ presentation: 'modal' }} />
          <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings" options={{ ...header, title: 'Settings' }} />
          <Stack.Screen name="history" options={{ ...header, title: 'History' }} />
          <Stack.Screen name="stats" options={{ ...header, title: 'Stats' }} />
        </Stack>
      </PlusProvider>
      </PrefsProvider>
    </SQLiteProvider>
  );
}
