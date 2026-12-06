# Setting up Plus purchases

The app code is ready. Purchases go live once the store products and RevenueCat
are configured with **exactly these identifiers**:

| What | Identifier |
|---|---|
| RevenueCat entitlement | `plus` (in `src/lib/plus.ts`) |
| RevenueCat offering | `default` — mark it **Current** |
| Annual package | `$rc_annual` → product `plus_annual` |
| Lifetime package | `$rc_lifetime` → product `plus_lifetime` |

Until RevenueCat keys are set, development builds show **sample prices**, and
"buying" just flips the **Settings → Developer → Simulate Plus** switch.

## 1. App Store Connect (iOS)

1. Create the app (bundle id `com.dminond.feedingtracker` — confirm first; it can't change later).
2. Agreements, Tax and Banking: accept the **Paid Apps** agreement (purchases fail without it).
3. **Subscriptions** → create group "Plus" → subscription `plus_annual`, duration 1 year,
   set price. Add an **Introductory Offer**: free, 1 week (shows as "7 days free").
4. **In-App Purchases** → Non-Consumable `plus_lifetime`, set price.
5. For each product add a display name, description and review screenshot (the paywall).
6. App Store Connect → Users and Access → **Sandbox** → add a sandbox tester for testing.
7. Generate an **In-App Purchase Key** (Users and Access → Integrations) and upload it to RevenueCat.
8. Optional: enroll in the **App Store Small Business Program** (15% commission).

## 2. Google Play Console (Android)

1. Create the app (package `com.dminond.feedingtracker`).
2. Upload any build (e.g. `eas build --profile preview --platform android` as AAB, or
   production) to the **Internal testing** track. Play won't let you create products until
   an app bundle with the billing permission has been uploaded.
3. **Monetize → Subscriptions** → `plus_annual` → base plan `annual`, auto-renewing,
   1 year, set price → add an **offer**: free trial, 7 days, eligibility "new customer acquisition".
4. **Monetize → In-app products** → `plus_lifetime`, set price, activate.
5. Setup → **License testing**: add your Google account so test purchases aren't charged.
6. Create a service account with Play access and upload its JSON key to RevenueCat
   (RevenueCat's dashboard walks you through it).
7. Optional: enroll in the 15% service fee tier.

## 3. RevenueCat

1. Create a project with an **App Store** app and a **Play Store** app.
2. **Products**: import `plus_annual` and `plus_lifetime` from each store.
3. **Entitlements**: create `plus`, attach all four products.
4. **Offerings**: create `default`, make it Current, add packages
   Annual (`$rc_annual`) and Lifetime (`$rc_lifetime`) with the matching product per store.
5. **API keys**: copy the public iOS (`appl_…`) and Android (`goog_…`) SDK keys.

## 4. Keys in the app

```bash
cp .env.example .env    # fill in both keys for local dev builds
# and for EAS builds:
npx eas-cli@latest env:create --name EXPO_PUBLIC_REVENUECAT_IOS_KEY --value appl_xxx --environment production --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_REVENUECAT_ANDROID_KEY --value goog_xxx --environment production --visibility plaintext
```

These are public SDK keys, designed to ship inside the app. Never put a RevenueCat
**secret** key in the app.

## 5. Test

- iOS: development build on a real device, sign in with the sandbox tester when buying.
  Sandbox renewals are accelerated (1 year ≈ 1 hour).
- Android: install from the internal testing track with a license-tester account.
- Check: trial CTA shows → purchase unlocks Plus → kill and relaunch (still Plus) →
  delete and reinstall → **Restore purchases** brings Plus back.

## Before submitting

- Replace the support email placeholder in `../privacy.html`.
- App Store review needs a working purchase flow in the sandbox and the paywall's
  Restore / Terms / Privacy links (already there).
