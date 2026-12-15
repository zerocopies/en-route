# En Route — Handover v2

Date: 2026-01. Version: **v0.4.0** (marker is visible in-app: sign-in screen + dashboard).
Branch: `vibe/dvir-mvp-737ded` · PR: [#1](https://github.com/zerocopies/en-route/pull/1) · Repo: `zerocopies/en-route`.

## What is built (working, verified by automated tests + production build)

- **DVIR capture**: 24 components / 9 sections per 49 CFR §396.11 Appendix G; per-item OK / Defect / N/A; defect notes; minor/serious severity; defect **photos** (camera capture, compressed on-device); odometer; works **fully offline** (IndexedDB).
- **Compliance engine** (`lib/rules.ts`): completeness (§396.11(a)), defect descriptions (§396.11(b)), driver certification (§396.11(c)(1)), repair certification (§396.11(c)(2)), prior-defect carryover blocks dispatch (§396.13(a)). 17 unit tests in `tests/rules.test.ts`.
- **Driver sign-in**: name roster + 4-digit PIN (`lib/auth.ts`, seeded demo PINs in the file). Session gates the app; signature prefills.
- **Sync**: client outbox (`lib/sync.ts`) drains to `POST /api/inspections` when online; server file-backed store (`lib/server/store.ts`, `data/inspections.json`).
- **Dispatcher Fleet board** (`/board`): live unit statuses, grounded units flagged, 15s polling.
- **Reports**: list, audit-ready in-app report, **Share** (Android share sheet → WhatsApp/Gmail via Web Share API) and **Download** (PDF via jsPDF → device Downloads folder, `DVIR-<id>.pdf`), Print (light print stylesheet).
- **Design**: dark gray + blue theme (`app/globals.css`), light-theme print override.
- **UI tests**: `tests/tristate.test.tsx` — 7 jsdom DOM-click tests proving OK/Defect/N-A taps, notes, severity. Total suite: 24 tests, all passing.

## How to run

```bash
git clone https://github.com/zerocopies/en-route && cd en-route
git fetch origin pull/1/head:pr-1 && git checkout pr-1   # until PR #1 is merged; after merge use main
npm install
npm run test     # 24 tests must pass
npm run build
npm start        # open http://localhost:3000  (always localhost, never the LAN IP)
```

## KNOWN ISSUE: taps on OK/Defect/N-A reportedly not registering (unresolved on user's device)

Evidence collected so far:

- 24/24 automated tests pass, including 7 real DOM click tests on the exact control (jsdom + testing-library).
- A screenshot of the failing session showed the **old light theme, 3 tabs, no version marker** — i.e. a stale build was being served at `http://192.168.1.187:3000` (LAN IP, insecure origin, old code).
- Therefore the report is consistent with the browser/server running **stale code**, not a defect in the current code. It was never confirmed which version the failing browser actually had.

Before diagnosing anything else, verify the version marker:

1. The app **must** show `En Route v0.4.0` (login footer / dashboard header). If not visible → stale cache or stale build; fix that first.
2. `git log --oneline -1` must show `f63f2fc` (or later). `npm run build` must be re-run after every pull.
3. Open `http://localhost:3000` only. DevTools (F12) → Console: any red errors there are the real clue — paste them into the next session.
4. If v0.4.0 is visible and clicks still fail: F12 → Console → click a button → report the exact error. Next suspects, in order: a hydration error (React logs it), a browser extension (test in Incognito), or an old service worker (DevTools → Application → Service Workers → Unregister → reload).

## Making it a phone app (APK)

The app is a PWA — it installs from a browser with no APK. Two paths:

**Path A — recommended (no APK): host it, install the PWA.**

1. Push/merge the branch to `main`.
2. Vercel (free): vercel.com/new → import `zerocopies/en-route` → Deploy (auto-detects Next.js). Requires removing nothing.
3. Open the Vercel URL on the phone → Chrome ⋮ → **Add to Home screen → Install**. Full-screen app, offline-capable.
4. Note: `/api/*` sync works on Vercel; the file store resets on redeploy (see Roadmap).

**Path B — real APK via TWA (needs Path A's URL first):**

1. Install Node 18+ and JDK 17 + Android Studio.
2. `npm i -g @bubblewrap/cli`
3. `bubblewrap init --manifest https://YOUR-APP.vercel.app/manifest.webmanifest`
4. `bubblewrap build` → produces `app-release-signed.apk` (it generates and manages the signing key).
5. Install: `adb install app-release-signed.apk`.

Capacitor is an alternative wrap, but the app uses Next.js server routes (`/api`), which Capacitor's static wrapper cannot serve — it would require making the sync target configurable and building a client-only export. TWA avoids all of that.

## Roadmap (agreed with product owner)

1. **Persistence**: replace file store with Postgres (reminders/history must survive redeploys).
2. **Maintenance page**: service schedules + odometer-driven reminders (oil change etc.); notifications for dispatchers; driver app stays lean.
3. Numeric captures: only tire pressure + reefer temp (regulation/ROI-justified).
4. Server-side roster + PIN verification (currently on-device, plain-text seed — demo only).
5. Post-trip reports + driver handoff flow.
6. Page-level UI tests beyond TriStateControl; auth for `/api`.

## Honest limitations

- Single company, seeded roster, PINs in plain text — demo-grade auth.
- Server store is a JSON file; wiped on redeploy; no concurrency control.
- No HTTPS/CI/deploy pipeline in the repo; no analytics.
- CFR citations are section-level, not subsection-precise.
