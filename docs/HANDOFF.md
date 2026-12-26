# KhetMitra: handoff (read this first, then PROJECT_CONTEXT.md)

Smart-farm station + web dashboard for a college hackathon (deadline 1 Jan 2026-27). Frontend: React + Vite + TypeScript +
Tailwind. Deployed on Vercel: https://khet-mitra-web.vercel.app. Languages: English, Hindi, Gujarati.

## Rules (same as PROJECT_CONTEXT.md, plus what was learnt)
- Keep the design. Change only the files the task needs. Do not refactor unrelated code.
- `src/lib/api.ts`: do not change function names, parameters or return types. Keep mock data as the fallback for every feature.
- Every new UI text goes into ALL THREE files: `src/i18n/locales/dash.en.json`, `dash.hi.json`, `dash.gu.json`
  (crop and place names: `en.json`, `hi.json`, `gu.json` under `glossary`).
- Before finishing: `npm run build` (this runs `tsc -b` first) must pass.
- Never commit secrets: `.env*`, `DEVICE_KEY`, `DATA_GOV_API_KEY`, WiFi names or passwords.
- `server/` (Express + Firestore) is not used. Do not touch it.
- Work with git: `git pull` first, small commits, never two people editing the same file.

## What is real and what is simulated
| Part | Status |
|---|---|
| Soil moisture, air temperature (DHT11), air humidity, motion (PIR) | **Real**: ESP32 -> `/api/ingest` -> Redis -> `/api/sensors` -> simulator state. Tested with a fake device, real board pending |
| Weather (7 day) | Real, Open-Meteo, in `src/lib/weather.ts` |
| Mandi prices | Real, Agmarknet via `api/mandi.ts`; falls back to `public/mandi-snapshot.json`; history in Redis (`api/mandi-history.ts`) |
| Crop Doctor | Real, TensorFlow.js model in `public/models/crop-doctor/` (45 classes, 15 crops, 89.7% on the dataset test, weaker on internet photos). Farmer picks the crop first |
| Telegram alerts (dry soil, movement) | Real, in `api/ingest.ts`. Message received on a real phone using a fake test reading; real board pending |
| Offline mode | Service worker (`pwa/sw.js`). Tested in a headless browser; live site and phone not confirmed |
| Fertilizer plan | Real logic (ICAR/JAU tables), fixed price table |
| Soil pH, salinity, battery, pump, wildlife species, mesh (Zigbee), SMS/call log, Pest Watch | **Simulated** (`src/lib/simulator.ts`, `src/data/`). The Overview shows a "demo" chip on pH, EC and battery while the station is live |

## How data reaches the pages
- All pages read the farm state in `src/lib/simulator.ts`. `applyLiveFeed()` puts real station readings into that state, so every page
  shows them. The real station belongs to farm `farm-main` ("Main farm · AS-01"). Other farms stay simulated.
- "Live" labels show only while the station is sending, the main farm is selected and the browser is online (`useLiveStation.ts`).
- Offline: app files and the Crop Doctor model are saved after the first online visit. `/api/sensors` and `/api/mandi` are never
  cached (old data must not look live); mandi falls back to the snapshot with its date. A saved forecast is used only on the same day.
  A new deploy reaches the offline copy after all tabs of the site are closed.
- Telegram: dry = moisture below 25% (repeat after 6 h; a new alert is possible after 30% or more). Movement = at most one per 10 min,
  only when the PIR is ready. The message cannot say which animal.
- A reading older than 90 s means the station is silent: the dashboard goes back to simulation by itself.
- Crop Doctor: `src/lib/cropModel.ts` (loads the model, letterbox preprocessing, must match training), `leafDiagnosis.ts` (decision rules),
  `src/data/leafDiseases.ts` (names and advice in 3 languages; classes without an entry get generic advice).

## Services and environment variables
- Vercel project `khet-mitra-web`, Upstash Redis connected to it (free plan: watch the monthly command limit, about 14,000 commands a day while the station runs).
- Server-side env vars in Vercel: `DATA_GOV_API_KEY` (mandi), `DEVICE_KEY` (station password), `KV_REST_API_URL` and `KV_REST_API_TOKEN` (added by Redis).
- Telegram (Vercel only): `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `ALERT_LANG` (for example `gu,hi,en`). Redeploy after changing them.
- Local development: `.env.local` with `VITE_SENSOR_API=https://khet-mitra-web.vercel.app` to see real station data on localhost.

## Quick checks
- `/api/mandi`, `/api/mandi-history`, `/api/sensors` open in the browser and return JSON.
- Fake device (PowerShell): POST to `/api/ingest` with header `x-device-key` and JSON `{"soilMoisture":41,"temperature":29.5,"humidity":52,"motion":0,"pirReady":true}`.
- The badge in the top bar says "Live sensors" while the station is sending.

## Known limits (say them honestly in the presentation)
- Crop Doctor was trained on one dataset (FC45DHLPD, MNIT Jaipur, CC BY 4.0, DOI 10.17632/ph9g2cfxwm.1). Internet and phone photos look different, so it is less accurate there. No cumin.
- The DHT11 measures air temperature, not soil temperature. Soil sensor calibration was done by the hardware team (narrow raw range).
- The ESP32 uses WiFi and an unverified HTTPS connection (`setInsecure`): fine for a prototype, not for production.
- Telegram needs internet at the station and on the phone. The "Alerts & SMS" page is still a demo and does not list Telegram messages.
- Siren, auto irrigation, Zigbee mesh, SMS/call and camera animal detection are design only.

## Change log
- 27 Dec 2026: offline mode patch (`pwa/`, `OfflineBanner.tsx`, `main.tsx`, `vite.config.ts`, `DashboardLayout.tsx`, `dash.*.json`).
  **Confirm it is committed:** `pwa/sw.js` should exist.
- 27 Dec 2026: Telegram alerts (`api/ingest.ts`, `.env.example`); test message received. Several languages in one message was a
  second small patch: **confirm it is committed** (`alertLangs` should be in `api/ingest.ts`).
- 27 Dec 2026: false "Live" labels fixed (`useLiveStation.ts`, `OverviewPage.tsx`, `SoilPage.tsx`).

## Open work, split by files so two people never edit the same file
**Code (website):** check the live site on a phone and in all 3 languages; credits section (dataset, Open-Meteo, Agmarknet, ICAR);
"demo" labels on the simulated pages; confirm offline mode on the live site; test Telegram alerts with the real board.
**Docs (no code):** Hindi and Gujarati names for the 30 classes that only have generic advice (only `src/data/leafDiseases.ts`);
slides text, architecture diagram, demo script, question and answer sheet, README. Docs go in `docs/` and `README.md`.
**Hardware team:** firmware in `firmware/khetmitra_firmware_cloud/` (set own WiFi and `DEVICE_KEY` locally, never commit them), relay and pump later.
