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



# Crop Doctor model: briefing for improving it (read this fully before changing anything)

Project: KhetMitra (college hackathon, deadline 1 January). The Crop Doctor page runs a leaf-disease model **inside the browser**
(TensorFlow.js, photo never leaves the phone). Goal now: make the model **better on real photos** (phone and internet photos of
groundnut, cotton, wheat first). Also read `docs/HANDOFF.md` and `PROJECT_CONTEXT.md`.

## 1. What exists today (version 1)
- Dataset: FC45DHLPD, Jain A. K. et al., MNIT Jaipur, Mendeley Data, DOI 10.17632/ph9g2cfxwm.1, licence CC BY 4.0.
  15 crops, 45 classes. Download link that works inside Colab: `https://data.mendeley.com/public-api/zip/ph9g2cfxwm/download/1` (about 4.4 GB, zips inside zips).
- `ml/prepare_dataset.py` renames the 45 folders to `Crop___Problem`, shrinks photos to at most 256 px, keeps at most 1500 per class: 44,044 photos.
- Model: MobileNetV2 (ImageNet weights). Input: float32 `[1,224,224,3]`, **raw pixels 0..255** (the `Rescaling(1/127.5, offset=-1)` layer is inside the model).
  Head: GlobalAveragePooling, Dropout 0.3, Dense(45, softmax).
- Photos are **letterboxed** (scaled to fit, padded with black, `pad_to_aspect_ratio=True`). The website does the same in `src/lib/cropModel.ts` (`letterboxRect`). If you change this, change the website too.
- Training: split by `index % 10` (8 train, 1 val, 1 test). Mild augmentation (flip, brightness 15, contrast and saturation 0.9 to 1.1).
  Class weights. Part 1: head only, 10 epochs, lr 1e-3 (val acc 0.78). Part 2: last 50 layers, BatchNorm frozen, lr 1e-5, 10 epochs (val acc 0.90).
  EarlyStopping (patience 4), ReduceLROnPlateau. About 25 minutes per part on a Colab T4.
- Notebook: `ml/crop_doctor_colab.ipynb` (12 code cells, `USE_DRIVE` flag, Drive backup optional). Output `crop_doctor_model.zip` goes to `public/models/crop-doctor/`
  (`model.json`, 2 `.bin` shards, `labels.json` = the sorted 45 class names, which is the model's output order).

## 2. Results of version 1
- Test accuracy on the dataset's own test split: **89.7 %**.
- Target crops: Groundnut 96 to 98 %, Wheat 95 to 99 %, Cotton 89 to 100 %.
- Weak: Cassava mosaic 60 %, Cassava brown spot 65 %, Rice brown spot 65 %, Tomato leaf blight 68 %, Citrus canker 70 %, Maize leaf spot 75 %, Rice leaf blast 76 %.
- **Be suspicious of the high scores.** Cotton has exactly 1000 photos in every class, and some classes score 100 %. The dataset may contain augmented copies of the
  same photo, which can leak between train and test. The dataset test score is probably too optimistic.

## 3. The real problem: photos from outside the dataset
Tested in the browser with internet photos (not in the dataset):
| Photo | Result without crop selection |
|---|---|
| Wheat rust | Brown rust, 100 % (good) |
| Groundnut leaf spot (tikka) | Late leaf spot, 78 % (good) |
| Healthy groundnut | **Chilli healthy 86 %** (wrong crop) |
| Mango leaf (not supported) | **Chilli healthy 96 %** |
| City skyline | **Wheat healthy 93 %** |
| Cotton leaf, spotted leaf | "Not sure" |
The model has no "other / not a leaf" option, "healthy" classes act as a dumping ground, and its confidence is not honest (domain gap: lab-like training photos vs phone/internet photos).

## 4. Safeguards already on the website (do not remove, they work with any model)
- The farmer picks the crop first (default: the farm's crop); the prediction is restricted to that crop's classes (`restrictToCrop` in `src/lib/cropModel.ts`).
- Photo must be at least 12 % plant-coloured (`plantFraction`), else "does not look like a leaf".
- With a chosen crop: if the model puts under 1 % of its probability on that crop, "not sure"; otherwise the shown confidence is scaled by `sqrt(mass / 0.3)` (`src/lib/leafDiagnosis.ts`, `decide()`).
- Without a chosen crop: confidence under 0.6 gives "not sure".

## 5. The contract between model and website (keep it, or change both sides)
- Input: 224x224x3 float32 raw 0..255, letterboxed. Output: softmax over N classes in the order of `labels.json`.
- Class names must look like `Crop___Problem` (three underscores; `healthy` for healthy leaves). The website uses the crop part for the crop selector and
  `src/data/leafDiseases.ts` for names and advice in English, Hindi and Gujarati. Classes without an entry get generic advice.
  Hand-written advice exists for: Groundnut (Late_leaf_spot, Nutrition_deficiency, healthy), Cotton (Bacterial_blight, Leaf_curl_virus, healthy),
  Wheat (Brown_rust, Yellow_rust, healthy), Potato (3 classes), Tomato (Septoria_leaf_spot, healthy), Maize healthy. **Keep these names stable**, or update `leafDiseases.ts`.
- The crop list for the selector is `SUPPORTED_CROPS` in `src/data/leafDiseases.ts`. A new crop needs an entry there and a name in the glossary of `en.json`, `hi.json`, `gu.json`.
- Model size: keep the TF.js files under about 15 MB (float16 quantised today).

## 6. Hard-won lessons about Colab and the export (do not rediscover these)
- Colab sessions can vanish and take `/content` with them. Save checkpoints and `saved_model` to Google Drive (`USE_DRIVE = True`).
- Current Colab (Python 3.13, TF 2.22, numpy 2) breaks the old `tensorflowjs_converter`: `np.object` is missing and `tensorflow_hub` fails
  (`tf.compat.v1.estimator`). What worked: run the converter in a **subprocess** that first restores the old numpy names (`object, bool, int, float, complex, str`)
  and puts a dummy module in `sys.modules['tensorflow_hub']`, then calls `tensorflowjs.converters.converter.pip_main()` with
  `--input_format=tf_saved_model --output_format=tfjs_graph_model --signature_name=serving_default --saved_model_tags=serve --quantize_float16=*`.
  Fallback: a separate Python 3.10 environment made with `uv`, with `tensorflow==2.15.0`, `tensorflowjs==4.17.0`, `numpy<2`, `setuptools<70`.
  The export cell in `ml/crop_doctor_colab.ipynb` already does this. **Test the export of any new architecture early**, before spending an hour training it.
- Always test the final model in the browser (`npm run dev`) with real photos. The Colab result alone is not enough (a preprocessing mismatch once cut the score).

## 7. What to do (suggested order, about 5 days are left)
1. **Build a real-world test set first.** About 30 to 50 labelled photos per target crop and class (groundnut, cotton, wheat; healthy and diseased) from phones and the internet,
   stored as `realworld_test/Crop___Class/*.jpg`. Report accuracy on it next to the dataset test. Without it nobody can tell whether v2 is better.
2. **Check for leakage:** find near-duplicate photos (perceptual hash) and split by group, not by index. Report how many duplicates were found.
3. **Train v2** with: stronger augmentation (random zoom and crop 0.6 to 1.0, rotation up to 25 degrees, bigger colour jitter, blur and noise);
   more varied data (the team's own field photos; optionally Kaggle datasets that contain field images, for example "multi-crop-leaf-disease", after checking
   licence, duplicates and label mapping); keep the same 45 class names (or add classes, following section 5).
4. **Add an "Other" class** (`Other___not_supported`) trained on negatives (other plants' leaves, flowers, general objects) so that mango leaves, skylines and
   hands are rejected by the model itself. This needs a small website change: treat that label as "not a supported leaf".
5. **Calibrate** the confidence (temperature scaling on the validation set) and re-tune the thresholds in section 4 on the real-world test set.
6. Export, test in the browser, then give a short report: dataset test accuracy, real-world accuracy per crop, weak classes, what changed, known limits.

## 8. Deliverables and rules
- New `ml/` notebook, new model files for `public/models/crop-doctor/`, and a patch for any website file that changed, with tests (`npm run build` must pass).
- Say honestly what was not tested. Never present a dataset score as the accuracy on farmers' photos.
- Do not commit secrets, WiFi passwords or API keys. Reply to the user in simple Hinglish, one task at a time.
