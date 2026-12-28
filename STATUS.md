# Project Status (Current State Only)

**Updated:** 2026-12-28
**Repo:** `baba7371/brightsmile-demo` (branch `main`)
**Scope:** Single dental clinic website (Bettiah, Bihar) — information site, not marketing.
**Stack:** Plain HTML5, CSS3, vanilla JS + zero-dependency Node builder (`scripts/build.mjs` → `scripts/build-doctor.mjs` → `dist/`) + one Netlify function (`netlify/functions/submission-created.mjs`).

> **Local pass in progress (NOT pushed or deployed):** 13-step dental-clinic hardening pass, one small commit per step.

## Dental Hardening Step Log

| Step | Files | Commands & Real Results |
|---|---|---|
| 1. Client gate (reject sample, `(sample)`, `नमूना`, demo names, demo `SITE_URL`, `[..]` agency, sample fees & landmarks even when phone/regNo filled) | `scripts/check-compliance.mjs`, `scripts/check-compliance.test.mjs`, `STATUS.md` | `npm run check` exit `0` (`eslint`, `stylelint`, `htmlhint` 8 files, `check-private` 72 files / 0 findings, `check-compliance` 13 files / 0 errors); `npm test` `25 pass, 0 fail` |
| 2. Client mode isolation & client-safe `netlify.toml` (ignores `site.*.config.local.json` and contact env overrides; default build mode is `client` so Netlify cannot publish demo for a client) | `scripts/build.mjs`, `netlify.toml`, `scripts/build-isolation.test.mjs`, `package.json`, `STATUS.md` | `npm run check` exit `0` (`check-private` 73 files / 0 findings); `npm test` `27 pass, 0 fail` |
| 3. Harden `submission-created.mjs` & privacy text (scheduling note in email only, never logs/Sheet; zero-channels alert & log; Apps Script `{ok:false}` failure; 8s `AbortController` timeout; server-side consent check) | `netlify/functions/submission-created.mjs`, `src/doctor/privacy.html`, `scripts/build-doctor.mjs`, `scripts/submission-created.test.mjs`, `STATUS.md` | `npm run check` exit `0` (`check-private` 73 files / 0 findings); `npm test` `30 pass, 0 fail` |
| 4. Expand `presets/dental.json` (`fillings`, `extraction`, `dentures`, `emergency-toothache` EN+HI), client overrides (`selectedServices`, `visitTypes`, `whatToBring`, `faqs`), and require `approval.contentApproved=true` in client mode | `presets/dental.json`, `scripts/build-doctor.mjs`, `scripts/check-compliance.mjs`, `scripts/check-compliance.test.mjs`, `STATUS.md` | `npm run check` exit `0`; `npm test` `31 pass, 0 fail` |
| 5. Replace fasting/OPD/outpatient/general-health/Doctor wording with dental wording (EN+HI), remove nursing home/ICU/beds/USG/lab/ambulance-provider code paths, and use `#tooth-mark` SVG in header | `src/doctor/index.html`, `src/doctor/clinic-card.html`, `src/doctor/privacy.html`, `presets/dental.json`, `site.dental.config.json`, `scripts/build-doctor.mjs`, `STATUS.md` | `npm run build:dental:demo` OK; zero matches for removed terms in `dist/`; `npm run check` exit `0`; `npm test` `31 pass, 0 fail` |
| 6. Per-client `og-cover.jpg` generator (clinic name only, no slogan, 1200×630 JPEG via `sharp`) | `scripts/build-doctor.mjs`, `scripts/build-isolation.test.mjs`, `STATUS.md` | `npm run build:dental:demo` OK; `npm run check` exit `0`; `npm test` `32 pass, 0 fail` |
| 7. Compliance v2.2.0 (`DENTAL_COUNCIL` default, dental preset only, scans Hindi dict + config strings + `alt` + `aria-label` + `site.webmanifest` + `404.html`, narrows Find Us skip to address/directions, new EN+HI catches & allowlist entries) | `config/compliance-terms.json`, `scripts/check-compliance.mjs`, `scripts/build-doctor.mjs`, `src/doctor/index.html`, `scripts/check-compliance.test.mjs`, `STATUS.md` | `npm run build:dental:demo` OK; `check-compliance v2.2.0 DENTAL_COUNCIL` 7 files / 0 errors; `npm test` `33 pass, 0 fail` |
| 8. Dental onboarding defaults (`specialtyPreset: "dental"`, `regulator: "DENTAL_COUNCIL"`, `theme: "dental_pine"`, `Dentist`, no NMC/General Physician fallback, `contentApproved` flag, `[AGENCY NAME]` default) | `scripts/onboarding-to-config.mjs`, `scripts/check-compliance.test.mjs`, `STATUS.md` | `npm run check` exit `0`; `npm test` `33 pass, 0 fail` |
| 9. Date-based holidays in open-now logic, IST `min` date & closed-day/holiday warning on form, clean `"Sunday"` closed day wording | `site.dental.config.json`, `scripts/build-doctor.mjs`, `src/doctor/index.html`, `js/doctor.js`, `scripts/build-isolation.test.mjs`, `STATUS.md` | `npm run build:dental:demo` OK; `npm run check` exit `0`; `npm test` `34 pass, 0 fail` |
| 10. Complete Hindi (address on map facade, dialog title/body, languages, bilingual privacy & clinic card), root-absolute paths on `404.html`, placeholder WA links stay on `#request-appointment` | `src/doctor/404.html`, `src/doctor/index.html`, `src/doctor/clinic-card.html`, `src/doctor/privacy.html`, `js/doctor.js`, `scripts/build-doctor.mjs`, `scripts/build-isolation.test.mjs`, `STATUS.md` | `npm run build:dental:demo` OK; `npm run check` exit `0`; `npm test` `35 pass, 0 fail` |
| 11. Archive non-dental presets (8), doctor configs (`site.doctor.config.json`, `site.config.json`, `netlify.doctor.toml`, `clients/doctor-example.json`), and legacy template files (`src/{index,404,privacy}.html`, `src/i18n.json`, `css/style.css`, `js/main.js`) to `/archive/`; update lint, `build.mjs`, `build-doctor.mjs`, `optimize-images.mjs`, `package.json` | `archive/**`, `eslint.config.js`, `scripts/optimize-images.mjs`, `scripts/build.mjs`, `scripts/build-doctor.mjs`, `package.json`, `STATUS.md` | `npm run check` exit `0` (`check-private` 73 files / 0 findings); `npm test` `35 pass, 0 fail` |
| 12. Rewrite `docs/CLIENT-HANDOVER.md` (enabled features only, National Dental Commission / State Dental Council marked `"verify with State Dental Council"`, flags `registerUrl`), update `README.md`, remove broken `scripts/run-lighthouse.mjs` | `docs/CLIENT-HANDOVER.md`, `README.md`, `package.json`, `scripts/run-lighthouse.mjs` (deleted), `STATUS.md` | `npm run check` exit `0` (`check-private` 72 files / 0 findings); `npm test` `35 pass, 0 fail` |
| 13. Delete stale `dist/`, rebuild via `npm run build:dental:demo`, verify zero doctor-demo strings in `dist/` | `dist/` (gitignored), `STATUS.md` | `npm run build:dental:demo` OK (`theme=dental_pine, preset=dental, site=bsdc-dental-demo.netlify.app, compliance=0 errors`); `Select-String` across HTML/manifest/JS: `ZERO_DOCTOR_DEMO_MATCHES`; final `npm run check` & `npm test` exit `0` |

### `NOT VERIFIABLE` (Requires Real Credentials / Device / Council)
- **Live deployment & Lighthouse on the new 13-step build:** Not pushed or deployed (per instructions). Live scores in Section 4 reflect earlier commit `0b570ab`.
- **Real client `build:client -- <slug>` end-to-end:** No real client JSON committed (only placeholders allowed in git).
- **Live email/Apps Script/Telegram delivery:** Requires real Netlify environment variables and a real form submission.
- **Real-device browser QA:** Android Chrome, Samsung Internet, iPhone Safari, 200% zoom, landscape, and `< 640px` stacked schedule cards.
- **Legal & dental council sign-off:** Verify `registerUrl` and all clinic copy with the dentist and **State Dental Council / National Dental Commission** (not legal advice).
- **Older git history:** Commits `dd89ab7`, `e28fee3`, `b8da53e` still contain an old personal email address (history not rewritten).

---

## 1. Live & Deployable Demos (Unified Engine)

The **legacy standalone dental template** (`src/index.html`, `css/style.css`, `js/main.js`, `site.config.json`) has been **retired** from active builds. Both demos and all client builds now run through the unified **`doctor`** template engine (`scripts/build-doctor.mjs`).

| Demo / Template | Config | Build Command | Live URL |
|---|---|---|---|
| **Dental demo** (`specialtyPreset: "dental"`, `theme: "dental_pine"`, `regulator: "DENTAL_COUNCIL"`) | `site.dental.config.json` | `npm run build:dental:demo` *(also `npm run build:demo`)* | https://bsdc-dental-demo.netlify.app/ |
| **Doctor demo** (`specialtyPreset: "general_physician"`, `theme: "editorial"`, `regulator: "NMC_SMC"`) | `site.doctor.config.json` | `npm run build:doctor:demo` | https://arogya-clinic-sample.netlify.app/ *(via `netlify.doctor.toml` / `SITE_TEMPLATE=doctor`)* |
| **Client site** | `clients/<slug>.json` | `npm run build:client -- <slug>` or `npm run new-client -- --csv=<file.csv>` | Per-client Netlify site |

---

## 2. 13-Item Pass Summary (Local Working Tree)

| # | Area | Status | Notes / Evidence |
|---|---|---|---|
| 1 | `SITE_URL` & QR clinic-card host check | **PASS (local)** | Doctor demo uses `https://arogya-clinic-sample.netlify.app`; dental uses `https://bsdc-dental-demo.netlify.app`. `build-doctor.mjs` validates `SITE_URL`, derives `cardUrl`, and fails the build if the rendered `clinic-card.html` Website host differs from `SITE_URL`. |
| 2 | Full Hindi coverage & build gate | **PASS (local)** | Added Hindi dictionaries for `day_*`, `venue_*`, `sNote_*`, `slot_*`, `directionsLabel`, `directionsText`, `ambLineText`, `landmarkText`, quick-facts, and jump-chips. Build fails on any missing or blank Hindi key when English is populated. Verified across both demos. |
| 3 | Grouped schedule UI & `< 640px` cards | **PASS (local)** | Grouped 1 row per day with `.time-stack`/`.time-pill` ranges (verified Monday renders 1 row with 2 `.time-pill` ranges). Stacked card CSS under `640px` via `data-label`. Real-device visual check: `NOT VERIFIABLE`. |
| 4 | Quick facts strip & sticky jump chips | **PASS (local)** | `.quick-strip` (today's hours synced by `doctor.js`, consultation fee, emergency availability, reception number) + sticky `.jump-bar` (`Timings`, `Fees`, conditional `Facilities`, `Emergency`, `Contact`). |
| 5 | Demo polish | **PASS (local)** | Single-line dismissible demo ribbon (`#demo-ribbon-close`), neutral geometric SVG `.demo-motif` in demo mode (no empty photo-slot text), removed `"6 services listed"` from dental demo. |
| 6 | Retire legacy dental template | **PASS (local)** | `scripts/build.mjs` and `package.json` route default/`dental` through `site.dental.config.json` → `build-doctor.mjs` (`theme: "dental_pine"`, `SAMPLE-000000 (demo placeholder)`). Legacy source files remain unused on disk. |
| 7 | Exact privacy processors & deduped addresses | **PASS (local)** | `dedupeAddress()` removes duplicated city/district/state/pin across `index.html`, `privacy.html`, and `clinic-card.html` (verified zero duplicate `Bettiah`/`West Champaran`). `privacy.html` lists only enabled services (Netlify, active `EMAIL_PROVIDER`, Google Sheets, Telegram, WhatsApp Cloud, analytics, click-to-load Maps); verified `EMAIL_PROVIDER=resend` renders `Email alert delivery: RESEND`. |
| 8 | Vertically centred 404 with Call & WhatsApp | **PASS (local)** | Both templates share `src/doctor/404.html` (`.error-page`/`.error-shell`/`.error-card`/`.error-actions`). Renders real `tel:` + `https://wa.me/` links when configured, and clean `index.html#request-appointment` links (no `target="_blank"`) when placeholders are used in CI demo builds. |
| 9 | Compliance engine `v2.1.0` & tests | **PASS (local)** | `config/compliance-terms.json` v2.1.0 adds `allowlist` (`"top floor"`, `"medication review"`, `"leading to"`, etc.), `skipInFields: ["address", "directions"]`, exact configured `doctor.registrationCouncil` + `doctor.registrationNumber` check (rejects `SAMPLE-` in client mode), word boundaries on council patterns, Hindi transliterations (`बेस्ट`, `टॉप`, `फ्री`, `डिस्काउंट`, `गारंटीड`, `पेनलेस`, `लेटेस्ट`, `एडवांस्ड`, `नंबर वन`), `शर्तिया इलाज`, `जड़ से खत्म`, price comparisons, self-praise, and `experienceVerifiedBy` gate for `showYears: true`. **24/24 unit tests passing**. |
| 10 | Onboarding v2 CSV & docs | **PASS (local)** | `scripts/onboarding-to-config.mjs` supports `doctor1_*`..`doctor3_*`, `services` (`Name~Description`), photo columns with mandatory `photo_consent`, per-day `sched_mon`..`sched_sun`, `experience_verified_by`, `email_provider`, `enable_google_sheet`, `enable_telegram`. Added blank `onboarding.csv`, `docs/ONBOARDING-README.md` (with example row), and updated `docs/ONBOARDING-FORM.md` (9 presets). |
| 11 | Terminology cleanup | **PASS (local)** | Updated `docs/google-apps-script.gs` (`'Appointment Requests'` tab, `'Request ID'` column), `docs/monthly-report-template.md`, and clinic-facing copy to use `"appointment requests"` rather than `"leads"`, and removed `"marketing"`, `"promotion"`, and `"lead generation"` from clinic-facing material. |
| 12 | Operations & contract docs | **PASS (local)** | `docs/OPERATIONS.md` adds email-provider sender verification (SPF/DKIM), domain purchase/transfer, content-update workflow & turnaround, and Netlify plan limits (`"verify current pricing"`). `docs/SERVICE-NOTES.md` adds price, term, renewal, termination, costs, update turnaround, suspension on non-payment, processor roles & breach notification, and Sheet ownership. |
| 13 | Live Lighthouse (3-run medians) | **MEASURED (on deployed `0b570ab`)** | Exact numbers recorded in Section 4 below. Re-run after pushing the uncommitted 13-item pass. |

---

## 3. Verification Snapshot (Local Working Tree)

- **`npm test`:** `24 pass, 0 fail` (7 suites covering compliance v2.1, allowlist, `skipInFields`, exact council/reg + `SAMPLE-` rejection, AI/stock image policy, forbidden features, `experienceVerifiedBy`, 120-day freshness, all 9 presets, multi-doctor/services/`photo_consent`/per-day-schedule CSV, and `submission-created.mjs`).
- **`dist/` assertions (`verify_dist.mjs`):** Grouped Monday row (`1` row, `2` `.time-pill` ranges), Hindi parity across `day_*`/`venue_*`/`sNote_*`/`slot_*`/`directionsText`/`directionsLabel`/`ambLineText`/`landmarkText`, zero duplicated `Bettiah`/`West Champaran`, `clinic-card.html` URLs match `SITE_URL`, `404.html` renders `tel:` + `https://wa.me/` when configured and safe internal links in placeholder CI mode, `privacy.html` lists exact active channels incl. `EMAIL_PROVIDER`, dental demo builds with `data-theme="dental_pine"`, `Bihar State Dental Council`, `SAMPLE-000000 (demo placeholder)`, and zero `"6 services listed"`.
- **Lint, security & compliance:** Run `npm run check` (`eslint`, `stylelint`, `htmlhint`, `check:private`, `check:compliance v2.1.0`) — see final check result after this update.

---

## 4. Live Lighthouse Mobile Benchmarks (3-run Medians, Deployed Commit `0b570ab`)

> These measurements were captured against the **currently deployed Netlify sites (`0b570ab`)**, **not** the uncommitted 13-item pass. Re-run after pushing to verify post-change LCP/CLS/transfer.

| Site | Perf (runs → **median**) | A11y | BP | SEO | LCP | CLS | TBT | Transfer |
|---|---|---|---|---|---|---|---|---|
| **Dental live** (`https://bsdc-dental-demo.netlify.app/`) | 93 / 84 / 90 → **90** | **100** | **93** | **66** | **2,030 ms** | **0.0008** | **335 ms** | **102.6 KB** |
| **Doctor live** (`https://arogya-clinic-sample.netlify.app/`) | 90 / 89 / 90 → **90** | **100** | **93** | **66** | **1,797 ms** | **0.1178** | **216 ms** | **193.2 KB** |

Notes on live scores:
- **BP `93`:** Netlify free tier injects `/.netlify/scripts/hud?variant=public`, triggering 2 harmless `about:srcdoc` CSP errors against strict `script-src 'self'; style-src 'self'`.
- **SEO `66`:** Expected in demo mode because `<meta name="robots" content="noindex,nofollow">` and `robots.txt: Disallow: /` are active.
- **Doctor live CLS `0.1178`:** Slightly above the `0.1` "Good" threshold on deployed `0b570ab`; inspect & re-measure after pushing the 13-item pass.

---

## 5. Key Commands

| Command | Purpose |
|---|---|
| `npm run build:dental:demo` | Build unified dental demo (`site.dental.config.json`) into `dist/` |
| `npm run build:doctor:demo` | Build unified doctor demo (`site.doctor.config.json`) into `dist/` |
| `npm run new-client -- --csv=<file.csv>` | CSV → `clients/<slug>.json`, build, compliance + private checks, prints Go-Live Checklist |
| `npm test` | Run all 24 compliance, onboarding, preset, and appointment-request function tests |
| `npm run test:lead` | Dry-run smoke test for `submission-created.mjs` |
| `npm run check` | `eslint`, `stylelint`, `htmlhint`, `check:private`, `check:compliance` |

---

## 6. NOT VERIFIABLE / Known Limitations

- **Uncommitted local changes:** The 13-item pass is verified locally only; not yet pushed to GitHub / Netlify.
- **Real devices:** Android Chrome, Samsung Internet, iPhone Safari, 200% zoom, landscape orientation, and visual `< 640px` stacked schedule cards — `NOT VERIFIABLE` in CLI.
- **Live delivery channels:** End-to-end Email SPF/DKIM sending, Google Sheets Apps Script append, and Telegram Bot delivery with real credentials — `NOT VERIFIABLE` in CLI.
- **Legal/regulatory sign-off:** Review by a qualified lawyer and State Medical / Dental / AYUSH Council — `NOT VERIFIABLE` (template docs are not legal advice).
- **Older Git history:** Commits `dd89ab7`, `e28fee3`, and `b8da53e` contain an old personal email address (see `FINAL-AUDIT.md` for `git filter-repo` instructions; history not rewritten).
