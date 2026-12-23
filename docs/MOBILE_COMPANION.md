# FitSync — Mobile Companion & Native Health Sync Guide

Wrap the live FitSync web app with **Capacitor** (or build an **Expo** companion) when ready for native **Android Health Connect** and **Apple Health** sync (**Phase 3.6**).

## Why Native Companion Beats Cloud-Only OAuth
- Reads **phone-only steps** directly from the device (no cloud delay).
- **Zero Google OAuth Test Users allowlist** and **zero 7-day token expiry**.
- Supports native push notifications for adaptive meal/workout nudges.

## Quick Capacitor Wrap Steps (Zero Backend Rewrite)
1. Install Capacitor CLI & core in a separate `mobile/` workspace:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
   npx cap init FitSync com.fitsync.app --web-dir out
   ```
2. Configure `server.url` to `https://fitsync-chi-ten.vercel.app` for instant over-the-air updates.
3. Add a Health Connect / HealthKit plugin and POST daily step totals into the existing `resolveStepWrite()` flow (`manual` override still takes precedence!).
4. Build signed AAB/IPA via Android Studio / Xcode and publish to Play Store / TestFlight.

## Regional Language Expansion (`i18n`)
Lightweight dictionary foundation is ready in `src/lib/i18n.ts` (`en`, `hi` Hindi, `mr` Marathi). Expand keys incrementally per screen without adding heavy runtime i18n bundles.
