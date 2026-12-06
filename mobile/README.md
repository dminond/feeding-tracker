# Feeding Tracker — mobile app

React Native (Expo) version of the feeding tracker for iOS and Android. See
[`../PLAN.md`](../PLAN.md) for the roadmap.

## Layout

```
src/
  app/            Expo Router screens (_layout.tsx sets up SQLite)
  components/     SideToggle, LastFeedCard, TodaySheet
  db/             database.ts (schema, migrations, App Group dir), feeds-repo.ts (queries)
  hooks/          useFeeds (data), useNow (30s clock + foreground refresh)
  lib/feeds.ts    pure logic (formatting, today filter, time clamping) + tests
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
