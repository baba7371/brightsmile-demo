# Final Audit Report — Doctor Template

**Date:** 2026-12-23
**Product:** Configurable Static Clinic Engine — Second Template: `doctor` (`Arogya Clinic (sample)`)
**Regulatory Reference:** National Medical Commission (NMC) *"Guidelines on Ethical Advertising and Public Communication"* (dated 6 October 2026). **Automated checks are not legal advice.**
**Demo Location:** Bettiah, West Champaran, Bihar 845438
**Output:** Static files (`dist/`) + existing Netlify function (`netlify/functions/submission-created.mjs`)

---

## Executive Summary

The existing static-site engine (`scripts/build.mjs` → `/dist`) was extended with a second, visually distinct, NMC-compliant template (`template: "doctor"`), reusing private config split, lead delivery pipeline, cookie-free tracking, self-hosted Latin + Devanagari fonts, `esbuild` minification + content hashing, Privacy Policy, dynamic CSP `_headers`, and linting/private checks. The existing `dental` template remains intact and passed its regression build.

### Existing Capabilities Reused (Nothing Missing)
- Private config split (`site.config.json` + gitignored `site.config.local.json` + `SITE_LOCAL_CONFIG`), `.gitignore`, `check-private.mjs`
- Lead pipeline (`netlify/functions/submission-created.mjs` + `docs/google-apps-script.gs`, extended to support `visit_type` and strip free-text `message` from logs)
- Cookie-free event tracking (`js/tracking.js`, default `"none"`)
- Dynamic CSP & immutable hashed asset headers in `dist/_headers`
- Self-hosted `.woff2` subsetted fonts (extended with self-hosted `Noto Serif` Latin + `Noto Serif Devanagari` for headings)
- Image optimisation (`scripts/optimize-images.mjs` + new `config/images.json` policy gate)
- Build-time QR SVG (`qrcode` dev-only dependency added for `clinic-card.html`)

### 3-Run Lighthouse CLI Mobile Median (`doctor` demo `dist/`, local uncompressed `http.server`)
- **Performance:** **`98`** *(runs: `99`, `98`, `98` — target `90+`)*
- **Accessibility:** **`100`** *(runs: `100`, `100`, `100` — target `95+`)*
- **Best Practices:** **`100`** *(runs: `100`, `100`, `100` — target `95+`)*
- **SEO:** **`66`** *(runs: `66`, `66`, `66` — ONLY failing audit is `is-crawlable(0)`, intentional in Demo Mode due to `noindex,nofollow` + `robots.txt Disallow: /`)*
- **LCP:** **`1,657 ms`** | **CLS:** **`0.0032`** | **TBT:** **`113 ms`** | **Total Transfer:** **`247.0 KB`** *(uncompressed, incl. Devanagari font triggered by the `हिंदी` toggle button — under `250 KB`)*

*(Also measured EN initial bundle size without Devanagari: `index.html=35.4 KB`, `css=16.9 KB`, `js=39.9 KB`, Latin fonts=`50.4 KB`, total=`142.6 KB`.)*

---

## Verification Matrix (`PASS` / `FAIL` / `NOT VERIFIABLE`)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| **A1** | `config/compliance-terms.json` banned EN + HI patterns (word-boundary, case-insensitive) + `data-compliance-ignore` opt-out | **PASS** | Upgraded `config/compliance-terms.json` (v2.0.0) with all required EN/HI terms using Unicode boundaries for Hindi short words (preventing false hits like `छूटे`/`छूटना`); `stripIgnoredHtmlBlocks()` verified by test. |
| **A2** | `scripts/check-compliance.mjs` runs automatically after every doctor build; fails on any hit outside `data-compliance-ignore` | **PASS** | Wired directly inside `scripts/build-doctor.mjs` (caught real hits `"step-free"` and preset draft status on first run; fixed cleanly). Standalone `npm run check:compliance:doctor` scanned `8` files: **`0` error(s), `0` warning(s)**. |
| **A3** | Required-elements check in client mode (`doctor.name`, `qualifications`, `registrationCouncil`, `registrationNumber`, address, phone, privacy contact, disclaimer, emergency box, `approval`) | **PASS** | `validateDoctorRequiredConfig()` verified: `node scripts/build.mjs --mode=client --slug=doctor-example` exited `1` listing missing fields; full temp client config exited `0` and kept `approval` out of public HTML. |
| **A4** | Image policy (`config/images.json`: `client_photo` \| `own_illustration` \| `none`; fail on `ai`/`stock`); demo uses CSS/SVG only; `SHOW_DOCTOR_PHOTO=false` | **PASS** | `config/images.json` declares `own_illustration`/`none` only; zero stock/AI images; `SHOW_DOCTOR_PHOTO: false` in `site.doctor.config.json`. |
| **A5** | Forbidden features blocked in code (testimonials, reviews, star ratings, `aggregateRating`/`Review` schema, before/after, patient counts, countdowns, referral rewards, social proof) | **PASS** | `forbiddenFeatures` enforced on raw HTML (outside `data-compliance-ignore`) in `scripts/check-compliance.mjs`. Verified zero hits on `doctor` dist and live client build. |
| **A6** | `docs/COMPLIANCE.md` (coverage, gaps, NMC 6 Oct 2026 summary, per-regulator checklists marked `"verify"`, sign-off checklist) | **PASS** | Written at `docs/COMPLIANCE.md`. |
| **A7** | Compliance fixture tests (banned phrase, missing reg no., AI/stock image, testimonial/`aggregateRating`/`Review` block) naming file and line | **PASS** | `npm run test:compliance`: **`8/8` passed** (`0` failed) across 2 suites. |
| **B** | Config schema (`clients/doctor-example.json`, `site.doctor.config.json` with `Arogya Clinic (sample)`, `Dr. Anand Verma`, `MBBS, MD (General Medicine)`, `SAMPLE-000000 (demo placeholder)`, Bettiah 845438, multi-venue schedule, closed days, fees, emergency, privacy, approval) | **PASS** | Verified in `site.doctor.config.json`, `clients/doctor-example.json`, and `scripts/build-doctor.mjs`. |
| **C1–C11** | All 11 single-page sections (compact header w/ HI/EN + A+, Today panel w/ IST multi-venue status + weekly table, text-only credentials, factual services, fees, 200-char form w/ no-symptom warning + honeypot + consent + WA fallback, printable Visit Planner, Find Us w/ EN+HI directions + click-to-load map + `.vcf` + Web Share, FAQs ending w/ disclaimer, Emergency box `112` + nearest hospital, Footer) + `privacy.html`, `404.html`, A5 `clinic-card.html` w/ build-time QR SVG | **PASS** *(build & code)* | Built via `npm run build:doctor:demo`, `htmlhint` passed `11` files (`0` errors), broken-link check passed (`0` broken links), `clinic-card.html` confirmed containing inline `<svg>` QR code. |
| **D** | 4 specialty presets (`general_physician`, `paediatrics`, `gynaecology_obstetrics`, `dermatology`) in EN + HI, marked `"draft: doctor must review before publishing"`, dermatology avoids cosmetic outcome promotion | **PASS** | All 4 presets created in `/presets/*.json` and scanned by `npm run check:compliance:doctor` (`0` errors, `0` warnings). Live client build tested specifically with `dermatology` preset (`PASS`). |
| **E** | Distinct visual design (warm off-white `#FAF6F0`, deep indigo `#1B2440`, muted amber `#965910`, `Noto Serif` + `Noto Serif Devanagari` headings, `Plus Jakarta Sans` + `Noto Sans Devanagari` body, editorial information-first layout, no stock/AI images) | **PASS** *(code & contrast)* / **NOT VERIFIABLE** *(live visual screenshots)* | `css/doctor.css` linted (`0` errors), Lighthouse Accessibility **`100`** (contrast checks passed). Live screenshot / `320`–`1280` viewport visual matrix and `A+` zoom check were not executed in a live browser this turn. |
| **F** | Lead pipeline (`visit_type` support, free-text `message` truncated & stripped from logs; `docs/google-apps-script.gs` updated; `privacy.html` lists exact enabled services & states not for emergencies/medical advice; cookie-free tracking events) | **PASS** *(dry-run & unit)* / **NOT VERIFIABLE** *(live Sheet/Telegram)* | Verified `submission-created.mjs` dry-run strips `SENSITIVE_SYMPTOM_SHOULD_NOT_BE_LOGGED`, rejects honeypot, rejects `<2s`, rejects `0000000000`. |
| **G** | Schema.org `Physician` / `MedicalClinic` + informational `FAQPage` (NO ratings/reviews); demo `noindex`, live `sitemap.xml` + canonical + OG | **PASS** | Full temp live doctor client build verified `Physician`, `FAQPage`, zero `aggregateRating`/`Review`, `robots.txt Allow: /`, and `sitemap.xml` including `clinic-card.html`. |
| **H** | Performance (`90+`), Accessibility (`95+`), Best Practices (`95+`), SEO (`95+` / demo explained), `<250 KB`, self-hosted Latin + Devanagari fonts, `lang` attribute switching, reduced motion | **PASS** | Lighthouse 3-run median: **Perf `98` / A11y `100` / BP `100` / SEO `66`** (expected demo `noindex`); transfer **`247.0 KB`** (EN-only bundle **`142.6 KB`**). |
| **I** | Docs: `docs/CLIENT-APPROVAL.md`, `docs/SERVICE-NOTES.md`, `docs/hindi-review.md` | **PASS** | `docs/CLIENT-APPROVAL.md`, `docs/SERVICE-NOTES.md` (marked *"not legal advice, have a lawyer review the contract"*), `docs/hindi-review.md` updated with **134** doctor keys alongside dental keys. |
| **J1** | `npm run check` (`eslint`, `stylelint`, `htmlhint`, `check:private`, `check:compliance`) | **PASS** | Zero errors, zero findings (`check-private` scanned `57` files). |
| **J2** | Dental template regression build (`build:demo:ci`) | **PASS** | `[build:demo] OK` (`style.1ad3f68e.css`, `main.e7834f7f.js`, `i18nKeys=152`). |
| **J3** | Live interactive viewport matrix (`320`, `360`, `390`, `414`, `768`, `1024`, `1280px`) & `A+` zoom visual check + real-device form POST | **NOT VERIFIABLE** | Live browser subagent was not run in this pass, and real Netlify form POST / live Sheet / live Telegram require deployed env vars. |

---

## Remaining Manual Steps (Before Launching Any Paying Doctor Site)
1. **Real-device visual & interaction QA:** Open the `doctor` demo on Android Chrome, Samsung Internet, and iPhone Safari at `320`–`1280 px`, test `HI / EN` switching, `A+` large text mode, Today panel status, Visit Planner print, A5 `clinic-card.html` print + QR scan, `.vcf` contact import, and click-to-load map.
2. **Review Hindi copy:** Check the 134 doctor template strings in `docs/hindi-review.md` and the 4 presets in `/presets/*.json`.
3. **Doctor sign-off:** Have the doctor edit/approve every preset item, fill real council registration details and `approval { approvedBy, approvedOn, version }` in `clients/<slug>.json`, and sign `docs/CLIENT-APPROVAL.md`.
4. **Legal review:** Have a lawyer review `docs/SERVICE-NOTES.md` and Privacy Policy wording (`docs/COMPLIANCE.md` is not legal advice).
5. **Deploy & test live lead delivery:** Set Netlify env vars (`SHEET_WEBHOOK_URL`, `SHEET_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `AGENCY_ALERT_CHAT_ID`), update Apps Script (`docs/google-apps-script.gs`), submit one real test enquiry, verify it arrives without logging any medical note, and delete the test row.
6. **Git push decision:** Review local changes and commit/push when ready. *(Keep `site.doctor.config.json` demo-safe; store real client configs in gitignored `clients/<slug>.json`.)*

---

## Doctor Template Update Pass (2026-12-23)

All 7 follow-up changes were applied and verified:

| # | Change | Status | Evidence |
|---|---|---|---|
| **1** | Phrase-only matching for `"offer"` and `"free"` in `config/compliance-terms.json` + unit tests for both allowed and blocked cases | **PASS** | Plain phrases (`"services offered"`, `"free parking"`, `"step-free access"`, `"cookie-free"`) return `0` hits; inducement phrases (`"special offer"`, `"limited offer"`, `"discount"`, `"20% off"`, `"free consultation"`, `"free checkup"`, `"free treatment"`) fail with `PRO-01`. Verified in `npm run test:compliance` (`11/11` passed). |
| **2a–h** | Fee list table (`Consultation` & `Follow-up` required, `Last updated`, `"Fees may change; please confirm at reception."`), icon-free facilities checklist (`true` items only), ambulance rule, required emergency section (hours, available services, nearest hospital, `112`), separate contacts (reception / WhatsApp / emergency / ambulance), timings + holidays + separate emergency timings, payment modes + confirmed-only `acceptedSchemes[]`, and Before You Come (documents, fasting instructions per test, first visit vs follow-up) | **PASS** | `12/12` HTML verification checks passed against rebuilt `dist/index.html` (`doctor.b23f0843.css`, `doctor.3258a3cd.js`). Unconfirmed `acceptedSchemes`, false facilities (`lab`, `xray`, `usg`, `beds`, `icu`, `femaleDoctorAvailable`), and non-own ambulance verified handled strictly per config. |
| **3** | Call (reception), WhatsApp (`"I would like to ask about an appointment. Name: ___"`), Directions, and exact WhatsApp notice text | **PASS** | Confirmed present verbatim in `dist/index.html` and `js/doctor.js` (`EN` and `HI`); zero broadcast/marketing WhatsApp. |
| **4** | `Last updated` stamped from `contentUpdatedOn`; client build fails if older than 120 days (override: `--allow-stale`) | **PASS** | Verified in `validateDoctorRequiredConfig()` test (`2026-01-01` failed with `REQ-STALE-CONTENT`; `allowStale: true` bypassed). |
| **5** | Standalone page per clinic (no ranking/ratings/top/featured directory) | **PASS** | Policy documented in `docs/ONBOARDING-FORM.md`; engine builds one standalone clinic per config. |
| **6** | `scripts/onboarding-to-config.mjs` CSV → `clients/<slug>.json` converter failing on missing required fields | **PASS** | Added zero-dependency RFC-4180 CSV converter (`npm run onboarding:csv`); unit test confirmed valid CSV conversion and clear error on missing required columns. |
| **7** | `docs/ONBOARDING-FORM.md` listing every field, required status, and confirmer (`Doctor` / `Reception`) | **PASS** | Written at `docs/ONBOARDING-FORM.md`. |
| **Check** | `eslint`, `stylelint`, `htmlhint`, `check:compliance:doctor`, `check:private` | **PASS** | All checks exited `0`; `check-private` scanned `60` files with `0` findings; `check:compliance:doctor` scanned `8` files with `0` errors and `0` warnings. |

---

## Unification & Hardening Pass (2026-12-23)

| Item | Requirement | Status | Evidence |
|---|---|---|---|
| **1** | Unify templates (`doctor` supports dentists; add `dental`, `ent`, `eye`, `orthopaedics_physio`, `homeopathy_ayush` EN+HI factual presets marked `"draft: doctor must review"`; `DENTAL_COUNCIL` for dental; `dental_pine` theme; mark old dental template legacy) | **PASS** | Added 5 presets under `presets/`; all **9 presets** passed `scanTextForCompliance` with `0` errors. Added `theme: "dental_pine"` in `css/doctor.css` + `scripts/build-doctor.mjs` (verified `data-theme="dental_pine"` & `preset=dental` client build). Marked `site.config.json` `"legacy": true`. |
| **2** | Multiple doctors per clinic + `establishmentType: "nursing_home"` (beds, ICU, ambulance, emergency hours, visiting-doctor directory) | **PASS** | `scripts/build-doctor.mjs` renders every doctor in `doctors[]` and renders `#nursing-home` (beds, ICU, ambulance, emergency hours, visiting doctors table). `validateDoctorRequiredConfig()` validates every doctor in `doctors[]` (unit test passed). |
| **3** | Email as default lead alert channel (configurable provider, env vars only); Telegram & Sheet optional; WhatsApp primary CTA; update `docs/OPERATIONS.md` | **PASS** *(unit tests)* / **NOT VERIFIABLE** *(live SMTP/API)* | Added `sendEmailAlert()` (`resend` \| `brevo` \| `webhook`) in `netlify/functions/submission-created.mjs`; WhatsApp is first/primary CTA (`.btn--whatsapp`) in `src/doctor/index.html`; `docs/OPERATIONS.md` updated. |
| **4** | Bind `clinic.landmarkHi` to `data-i18n` span + fail build if any visible string missing Hindi key | **PASS** | Bound `<span data-i18n="landmarkText">`; verified `hi-IN.landmarkText` populated and `0` missing Hindi keys across `dist/index.html`. |
| **5** | Confirm `check-compliance.mjs` runs on every build mode and every template + test each | **PASS** | Added automatic compliance run to legacy `dental` branch in `scripts/build.mjs` alongside `scripts/build-doctor.mjs`. Verified all 4 combinations (`dental+demo`, `dental+client`, `doctor+demo`, `doctor+client`) output `compliance=0 errors`. |
| **6** | Analytics support for provider `"cloudflare"` + dynamic CSP + docs | **PASS** | Updated `js/tracking.js` (`static.cloudflareinsights.com/beacon.min.js`), dynamic CSP in both builders (`static.cloudflareinsights.com` / `cloudflareinsights.com`), verified in `dist/_headers`, documented in `docs/OPERATIONS.md`. |
| **7** | `npm run test:lead` (`DRY_RUN`) + unit tests for `submission-created.mjs` (honeypot, `<2s`, truncation, E.164 phone, channel failure fallback) | **PASS** | `scripts/submission-created.test.mjs` created and wired into `npm test` (`npm run test:lead:unit`); all unit tests passed with mocked `fetch` (zero network). |
| **8** | `scripts/new-client.mjs` (CSV → `clients/<slug>.json`, build, all checks, go-live checklist) + per-client Netlify deploy docs | **PASS** | End-to-end verified on synthetic CSV row (`GO-LIVE CHECKLIST` printed after build + compliance + private checks passed). Documented in `docs/OPERATIONS.md`. |
| **9** | Netlify config files for deploying `doctor` demo as a second site with its own `SITE_URL` | **PASS** | Added `netlify.doctor.toml` (`SITE_TEMPLATE = "doctor"`, `command = "npm run build:demo"`), documented in `docs/OPERATIONS.md`. |
| **10** | Archive pre-fix sections of `AUDIT.md` into `AUDIT-ARCHIVE.md`; write `STATUS.md` with current state only | **PASS** | Created `AUDIT-ARCHIVE.md` and `STATUS.md`; slimmed `AUDIT.md` to a concise index. |

### Your Remaining Manual Steps
1. *(Done)* Second Netlify site deployed at https://arogya-clinic-sample.netlify.app/ (`SITE_URL` updated in `site.doctor.config.json` and `STATUS.md`). Push local updates when ready so the live site gets the latest unification pass, then confirm **Form detection** is enabled for `doctor-appointment`.
2. Set Email alert provider env vars (`EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_TO`) and optional Telegram / Google Sheet vars in Netlify UI for each live client site.
3. Submit one real end-to-end test enquiry on the deployed site and verify the alert arrives cleanly (no medical notes).
4. Test both demos on real devices (Android Chrome, Samsung Internet, iPhone Safari, 200% zoom, landscape).
5. Review Hindi strings in `docs/hindi-review.md` and all 9 presets in `/presets/*.json` before launching for paying clients.
6. Obtain doctor sign-off (`docs/CLIENT-APPROVAL.md`) and lawyer/council review (`docs/COMPLIANCE.md`, `docs/SERVICE-NOTES.md`).
7. Decide whether to scrub old Git commits (`dd89ab7`, `e28fee3`, `b8da53e`) using the `git filter-repo` steps in `FINAL-AUDIT.md`.

No further audit planned.
