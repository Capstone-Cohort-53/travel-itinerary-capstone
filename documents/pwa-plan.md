# TripsQueen PWA Plan

**Status:** Built on `feature/pwa` (2026-12-02): manifest, crown icons, service worker and offline page. Next up: mobile layout checks and an HTTPS install test.

## What was built
- `public/manifest.webmanifest`: name, colors, icons, and opens on `/my-trips`.
- `public/icons/`: the crown on Midnight Navy (192, 512, and a "maskable" 512 that phones can crop into a circle). `apple-touch-icon.png` was replaced with the crown too (it was the old "G" logo).
- `public/sw.js`: a hand-written service worker. We didn't use `vite-plugin-pwa` because it doesn't fit React Router's server-rendered build. It's "network first": it always asks the server, saves good answers, and uses the saved copy only when offline. Saved pages are cleared on sign-in and sign-out. To ship changes to it, bump `VERSION` at the top.
- `public/offline.html`: the "You're offline" page, for pages never opened before.
- `app/root.tsx`: links the manifest, adds theme-color meta tags, and registers the service worker.
**Decided:** 2026-12-01

## Goal
Make the TripsQueen website work as an app people can install on their phones, so they can quickly see their trip and activity details, even when they're offline.

## Why a PWA (Progressive Web App)
- It keeps the same React Router site and codebase. There's no Java or native code, and no separate app to maintain.
- It's free. There are no app-store fees ($99 a year for Apple) and no store review process. This fits the team's no-money stack.
- It doesn't change any forms, buttons or behavior, so it won't conflict with anyone else's features.

### Options we ruled out
- **Capacitor** (wraps the site for the App Store and Google Play): it costs money and goes through store review. We'd only revisit it if we really need store listings.
- **React Native**: it would mean rebuilding every screen. That's too much for the capstone.

## What we'll get
- A TripsQueen icon on the home screen that opens full-screen, with no browser bar.
- Trip and activity pages people have already viewed still open with no signal.
- Updates to the site show up in the app automatically.

## Build steps
1. `git pull` the latest `develop`, then merge it into `feature/pwa`.
2. **Manifest** (`site.webmanifest`): the app's name, short name, theme colors and icons. Icons are already in `frontend/public` (`apple-touch-icon.png`, `logo.png`, `favicon.png`), but we may need 192px and 512px PNG versions. Link it in `app/root.tsx`.
3. **Service worker** using `vite-plugin-pwa`. It saves the app shell and the trip and activity pages people have viewed so they open offline. API calls use network-first, falling back to the saved copy.
4. **Mobile checks**: the trip, activity and RSVP screens on a small phone screen.
5. Test "Add to Home Screen" on iPhone (Safari) and Android (Chrome), plus Lighthouse's PWA audit.

## Things to know
- The deployed site must use **HTTPS** before phones will offer to install it. Caddy can do this, so check it after the frontend is deployed (right now the dev server runs only the backend and redis).
- Login uses Google OAuth plus a session cookie. Make sure sign-in still works inside the installed app.
- As of 2026-12-01, the frontend had no manifest or service worker, so we're starting fresh.
