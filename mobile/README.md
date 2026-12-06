# Feeding Tracker — mobile app

React Native (Expo) version of the feeding tracker for iOS and Android. See
[`../PLAN.md`](../PLAN.md) for the roadmap.

## Layout

```
src/
  app/            Expo Router screens (_layout.tsx sets up SQLite)
    index.tsx       tracker (redirects to onboarding on first launch)
    onboarding/     welcome → web-app transfer → baby name
    import.tsx      feedingtracker://import?d=... from the PWA
  components/     SideToggle, LastFeedCard, TodaySheet, OnboardingPage, Button
  db/             database.ts (schema, migrations, App Group dir), feeds-repo.ts, settings.ts
  hooks/          useFeeds (data), useNow (30s clock + foreground refresh)
  lib/feeds.ts    pure logic (formatting, today filter, time clamping) + tests
  lib/transfer.ts PWA → app transfer format, parsing, duplicate detection + tests
  theme.ts        light/dark palette from the PWA
```

## Develop

```bash
npm install
npm test            # jest
npm run typecheck   # tsc --noEmit
npm run lint
```

The app uses native modules that aren't in Expo Go (datetimepicker, App Group entitlement),
so run it in a **development build**:

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                   # first time: links the Expo project
npx eas-cli@latest build --profile development --platform ios     # or android
npx expo start
```

## Schema changes

Append a new SQL string to `MIGRATIONS` in `src/db/database.ts`. Never edit a migration that
has shipped.

## Testing the PWA import

1. Open the PWA with `?move` in the URL (the button is hidden until launch) and tap
   **Move to the app → Copy link instead**.
2. Or simulate the deep link against a dev build:
   `npx uri-scheme open "feedingtracker://import?d=<payload>" --ios` (or `--android`).

To see onboarding again, delete and reinstall the app.

## Purchases (Plus)

RevenueCat via `src/purchases/plus-provider.tsx`. Without keys, the paywall shows sample prices
and Settings → Developer → Simulate Plus toggles Plus. Store + RevenueCat setup:
[`docs/purchases-setup.md`](docs/purchases-setup.md).

Gate a feature with `usePlusGate()`:

```tsx
const gate = usePlusGate();
<Button onPress={() => gate('export', exportCsv)} title="Export" />
```
