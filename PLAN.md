# Feeding Tracker — Native App Plan

Turn the PWA (`index.html`) into a React Native app for iOS and Android, published on
the App Store and Google Play: **free core, paid "Plus" tier**.

Guiding principle: the app's value is *one tap, which side*. Premium features must keep
it that way. No feature creep into an all-in-one baby tracker.

---

## Stack

| Concern | PWA today | React Native (`mobile/`) |
|---|---|---|
| Framework | Plain HTML/JS | Expo (SDK 58, managed / CNG), TypeScript, Expo Router |
| Storage | `localStorage` (last 100) | `expo-sqlite`, unlimited history, versioned migrations |
| Toggle pill animation | CSS | `react-native-reanimated` |
| Today's feeds sheet | CSS sheet | Reanimated sheet (swap to `@gorhom/bottom-sheet` if gestures needed) |
| Exact-time picker | `datetime-local` | `@react-native-community/datetimepicker` |
| Tap feedback | `navigator.vibrate` (no-op on iOS) | `expo-haptics` |
| Dark mode / notch | CSS | `useColorScheme`, `react-native-safe-area-context` |
| Updates | `version.json` + service worker | EAS Update (OTA JS) + store releases |
| Builds | GitHub Pages | EAS Build (no Mac needed) |
| Purchases | — | RevenueCat (`react-native-purchases`) |
| Sync (later) | — | Supabase (anonymous auth + family code) |

Repo layout: the PWA stays at the repo root (GitHub Pages keeps serving it); the app lives
in `mobile/`.

## Data model (designed for future features)

```
babies:   id (UUID), name, createdAt, updatedAt, deletedAt?
feeds:    id (UUID), babyId, kind ('breast' | 'bottle'),
          side? (breast only), amountMl? + milk? ('breast_milk' | 'formula', bottle only),
          startedAt, endedAt?, createdAt, updatedAt, deletedAt?
settings: key, value   (onboarding, feeding mode, units, last bottle, Plus cache)
```

- **UUIDs + soft delete + updatedAt** → partner sync is last-write-wins on mostly
  append-only rows; no migration needed when sync lands.
- **kind** → breast and bottle feeds share one log, so sync, history, stats and widgets
  handle combo feeding with no special cases. A CHECK constraint keeps rows consistent.
- **amountMl** is stored in ml whatever the display unit (ml / oz is a per-device preference).
- **babyId** → twins is a UI change only.
- **endedAt** → a feed timer later without a migration.
- On iOS the database lives in the **App Group** container
  (`group.com.dminond.feedingtracker`) so widgets can read it.

---

## Free vs Plus

**Free (must be great on its own):** everything the PWA does — Left/Right, last feed, next
side, undo, adjust time, today's list — plus a 7-day history view. *All history is always
stored*; free only limits how far back you can see. Upgrading reveals data you already have.

**Plus**, ranked by value ÷ complexity:

| Feature | Why parents pay | Complexity |
|---|---|---|
| Home/lock-screen widgets | Glance at "Left · 2h 10m ago" at 3am without opening the app | Low–med (native widget target, App Group) |
| Feed reminders ("3h since last feed") | Sleep-deprived parents lose track | Low (local notifications) |
| Full history + stats (feeds/day, avg gap, L/R balance) | Pediatrician questions, reassurance | Low (local queries + one chart) |
| Export CSV / PDF | Doctor / lactation consultant visits | Low |
| Twins / multiple babies | Small market, very high willingness to pay | Medium UI, schema ready |
| Partner sync | Most-requested feature in the category | Medium–high — ship after launch |
| Feed timer + Live Activity | Optional; changes the one-tap model | Medium — only if users ask |

**Avoid:** sleep prediction, "AI insights", growth charts, diapers/pumping/solids, anything
resembling medical advice.

### Monetization
- RevenueCat for IAP: both stores, receipts, restore, entitlements.
- One tier, **Plus**: annual subscription + lifetime unlock, 7-day free trial. Feeding
  tracking lasts ~6–12 months per baby, so lifetime sells well; sync server cost is
  negligible at this scale and is included in Plus.
- Single entitlement (`plus`). No à-la-carte unlocks.

### Store / compliance checklist
- Dev builds required for IAP (not Expo Go); sandbox-test on both stores.
- Paywall must have Restore Purchases + Terms + Privacy links (Apple).
- Category: Health & Fitness or Lifestyle — **not** the Kids category.
- Privacy policy (v1: no data leaves the device). Update privacy labels + add in-app
  "Delete my data" when sync ships.
- Enroll in Apple Small Business Program / Google 15% tier.
- Accounts: Apple Developer ($99/yr), Google Play ($25 one-time), Expo, RevenueCat.

---

## Roadmap

### Phase 0 — Setup ✅
- [x] Expo app in `mobile/` (TypeScript, Expo Router, React Compiler)
- [x] `eas.json` with development / preview / production profiles
- [x] Jest (`jest-expo`) for pure logic
- [ ] `eas init` (links Expo project id), first development build on a real phone

### Phase 1 — PWA parity ✅ (scaffolded; needs on-device testing)
- [x] SQLite schema + migrations, default baby row
- [x] Pure logic in `src/lib/feeds.ts` with tests
- [x] `useFeeds()` hook: log / undo / set last time / today
- [x] Main screen: toggle, last-feed card, 5s undo, adjust-time chips + exact picker, next side
- [x] "N feeds today" footer → sheet listing today's feeds with gaps
- [x] Re-render every 30s and on foreground; midnight rollover
- [x] PWA palette, light/dark
- [ ] App icon + splash from `icons/` (currently Expo placeholders)
- [ ] Swipe-to-dismiss on the sheet

### Phase 2 — Migrate PWA data + onboarding ✅ (needs on-device testing)
The native app cannot read the PWA's localStorage, so the PWA hands its history over in a link.
- [x] PWA: "📱 Move to the app" sheet → `feedingtracker://import?d=<base64url JSON>`, plus
      "Copy link instead" fallback. **Hidden until launch**: flip `MOVE_TO_APP_LIVE` in
      `index.html` when the app is in the stores (test now with `?move` in the URL).
- [x] App: `/import` screen (deep link or pasted link) → preview → merge, skipping duplicates
      (same side within a minute), so importing twice is safe
- [x] Onboarding (first launch only): ① welcome with a live toggle demo → ② "new here" or
      "used the web app" (instructions + paste link) → ③ optional baby name → tracker
- [ ] Add App Store / Play links to the PWA sheet once the listings exist

### Phase 2.5 — Bottle feeds ✅ (needs on-device testing)
- [x] Schema migration 3: `kind`, `amountMl`, `milk` (table rebuild, tested against SQLite)
- [x] Feeding mode (onboarding step + Settings): Breast / Both / Bottle
- [x] Bottle sheet: stepper + presets, breast milk / formula, opens on the last bottle (2 taps to repeat)
- [x] "Next side" follows the last *breast* feed; last-feed card, undo, adjust time and today's
      list cover bottles; today's list shows total bottle volume
- [x] ml / oz preference, defaulting from the device region
- [x] Stats show daily bottle volume and breast vs bottle split

### Phase 3 — v1.0 launch (free + Plus, all on-device)
- [x] RevenueCat integration (`PlusProvider`), `usePlus()` / `usePlusGate()`, paywall screen
      (annual + lifetime, trial eligibility, restore, terms/privacy, dev sample prices)
- [ ] Store products + RevenueCat dashboard: see `mobile/docs/purchases-setup.md`
- [x] History screen: grouped by day with daily totals, long-press delete; 7 days free,
      everything with Plus (locked card shows how many earlier feeds are saved)
- [x] Stats screen (Plus): 7/30 days, feeds/day, typical (median) gap, bottle per day,
      stacked breast/bottle columns, bottle volume, left/right split, daily table.
      Chart colors validated for colorblind safety and contrast in light and dark
- [x] Reminders (Plus, **off by default**): one local notification N hours after the last feed
      started (2h / 2½h / 3h / 4h), reset by every feed, optional quiet overnight (10pm–7am, skipped
      not postponed). Permission asked only when turned on; stops if Plus lapses
- [ ] Widgets (Plus) — iOS WidgetKit (`@bacons/apple-targets`), Android (`react-native-android-widget`)
- [ ] CSV / PDF export (Plus)
- [x] Settings: Plus status, manage subscription, restore, baby name, web import, privacy, terms
- [x] Privacy policy page (`privacy.html`, served by GitHub Pages) — needs a real support email
- [ ] Store listings, screenshots, privacy labels, TestFlight / internal testing → release

### Phase 4 — v1.1 Twins
- [ ] Baby switcher, per-baby widgets and reminders

### Phase 5 — v1.2 Partner sync
- [ ] Supabase: anonymous auth, `families` + RLS, family invite code / QR
- [ ] Sync engine: push rows where `updatedAt > lastSyncedAt`, pull remote, last-write-wins
- [ ] In-app "Delete my data", updated privacy labels

---

## Open items
- Confirm bundle id / package name (`com.dminond.feedingtracker` placeholder) before the
  first store build — it can't change after publishing.
- Final app name for the stores (check trademark/availability).
- Pricing (set in App Store Connect / Play Console, mirrored in RevenueCat).
