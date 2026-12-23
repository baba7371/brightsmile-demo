# Project Status (Current State Only)

**Updated:** 2026-12-23
**Repo:** `baba7371/brightsmile-demo` (branch `main`)
**Stack:** Plain HTML5, CSS3, vanilla JS + zero-dependency Node builder (`scripts/build.mjs` → `dist/`) + one Netlify function (`netlify/functions/submission-created.mjs`).

---

## 1. Live & Deployable Templates

| Template | Status | Config | Build Command | Live URL |
|---|---|---|---|---|
| **Unified `doctor` template** (clinics, dentists, specialists, nursing homes) | **Primary / Active** | `site.doctor.config.json` (demo) or `clients/<slug>.json` | `npm run build:doctor:demo` / `npm run new-client -- --csv=...` | https://arogya-clinic-sample.netlify.app/ *(via `netlify.doctor.toml` / `SITE_TEMPLATE=doctor`)* |
| **Standalone `dental` template** (`BrightSmile Dental Care`) | **Legacy** *(maintained, no new clients)* | `site.config.json` | `npm run build:demo` | https://bsdc-dental-demo.netlify.app/ |

For all **new dentist clients**, use the unified **`doctor`** template with `"specialtyPreset": "dental"`, `"regulator": "DENTAL_COUNCIL"`, and `"theme": "dental_pine"`.

---

## 2. Unified `doctor` Template Capabilities

- **Themes:** `"editorial"` (warm off-white `#FAF6F0`, deep indigo `#1B2440`, amber `#965910`) and `"dental_pine"` (warm linen `#FAF7F2`, pine `#14453D`, terracotta `#B6422A`).
- **9 Bilingual Specialty Presets (`/presets/*.json`, EN + HI, marked `"draft: doctor must review"`):**
  `general_physician`, `paediatrics`, `gynaecology_obstetrics`, `dermatology`, `dental` (`DENTAL_COUNCIL`), `ent`, `eye`, `orthopaedics_physio`, `homeopathy_ayush` (`AYUSH`).
- **Multi-doctor & Nursing Home Support:** Renders every doctor in `doctors[]` (qualifications, council, registration number, languages). `establishmentType: "nursing_home"` (or `visitingDoctors[]`) displays beds, ICU, ambulance, emergency hours, and a Visiting Doctors Directory.
- **Sections:** Compact header (`HI/EN`, `A+`, Call, WhatsApp), first screen (WhatsApp primary CTA, Reception Call, Directions, WhatsApp appointment-only policy notice, printable A5 QR card), Doctor credentials, Today IST status & multi-venue schedule + holidays + separate emergency hours, Services offered, Icon-free Facilities (true items only), Fee list table (`Last updated` + disclaimer + confirmed-only `acceptedSchemes[]`), 200-char no-symptoms form, Before you come (documents, fasting notes, first-visit vs follow-up), Find us (EN/HI directions, bound `landmarkHi`, `.vcf` vCard, Web Share, click-to-load map), general health FAQs, Emergency box (`112` + nearest hospital), Footer (`Last updated`).
- **Supporting Pages:** `clinic-card.html` (A5 printable with build-time inline SVG QR code), `privacy.html`, `404.html`.

---

## 3. Compliance, Security & Privacy

- **Automated compliance checker (`scripts/check-compliance.mjs`):** Runs automatically on **all 4 build modes/templates** (`dental` demo/client, `doctor` demo/client).
- **Rules (`config/compliance-terms.json`):** Word-boundary EN + Unicode-boundary HI banned terms, **phrase-only matching** for `"offer"`/`"free"` (allows `"services offered"` and `"free parking"`), forbidden features (`aggregateRating`, `Review` schema, testimonials, star ratings, before/after, patient counts), `data-compliance-ignore` opt-out strictly for demo notices.
- **Image Policy (`config/images.json`):** `client_photo`, `own_illustration`, or `none` only (`ai`/`stock` fail client builds). Zero stock/AI images in repo; `SHOW_DOCTOR_PHOTO=false` by default.
- **Client-mode gates:** Every doctor's registration council & number, fee list (`Consultation` + `Follow-up` + `feesLastUpdated`), emergency details, privacy grievance contact, `approval { approvedBy, approvedOn, version }`, and **120-day `contentUpdatedOn` freshness gate** (`--allow-stale` override).
- **Hindi parity gate:** Fails build if any `data-i18n*` key is missing or blank in Hindi when English is populated (`landmarkHi` bound via `data-i18n="landmarkText"`).
- **Private-data guard (`scripts/check-private.mjs`):** Blocks Indian mobile numbers, non-example emails, Telegram tokens, Apps Script/webhook URLs, and bearer tokens.

---

## 4. Lead Delivery & Analytics

- **Default alert channel:** **Email** (`EMAIL_PROVIDER`: `resend` | `brevo` | `webhook`; credentials from Netlify env vars only).
- **Optional channels:** Google Sheets (`docs/google-apps-script.gs`), Telegram Bot, Meta WhatsApp Cloud API (off by default).
- **Safety:** Honeypot, `<2s` load-time check, `+91` E.164 phone normalisation, input truncation (`name=80`, `phone=16`, `message=200` doctor / `600` dental), free-text `message` **stripped from logs**, PII-free `lead_id` failure alert (`AGENCY_ALERT_CHAT_ID` / `AGENCY_ALERT_EMAIL`).
- **Analytics (`js/tracking.js`):** Cookie-free, DNT-respecting. Supports `"none"` (default), `"umami"`, `"plausible"`, and **`"cloudflare"`** (dynamic CSP updates automatically).

---

## 5. Key Commands & Onboarding

| Command | Purpose |
|---|---|
| `npm run new-client -- --csv=<file.csv>` | CSV → `clients/<slug>.json`, build, compliance + private checks, prints Go-Live Checklist |
| `npm run build:doctor:demo` | Build unified doctor demo into `dist/` |
| `npm run build:demo` | Build legacy dental demo into `dist/` |
| `npm run test` | Run compliance, phrase-matching, multi-doctor, preset, CSV, and lead-function unit tests |
| `npm run test:lead` | Dry-run smoke test for `submission-created.mjs` |
| `npm run check` | `eslint`, `stylelint`, `htmlhint`, `check:private`, `check:compliance` |

---

## 6. Verified Baseline & Known Limitations

- **Doctor demo Lighthouse mobile (3-run median, local uncompressed):** Performance **`98`**, Accessibility **`100`**, Best Practices **`100`**, SEO **`66`** *(demo `noindex`)*, LCP **`1,657 ms`**, CLS **`0.0032`**, TBT **`113 ms`**, transfer **`247.0 KB`** (`142.6 KB` EN initial load).
- **Dental demo Lighthouse mobile (baseline prior to photo-slot patch):** Performance **`95`**, Accessibility **`100`**, Best Practices **`100`**, SEO **`69`** *(demo `noindex`)*.
- **Legacy Netlify free-tier console note:** On free Netlify hosting, Netlify injects `/.netlify/scripts/hud?variant=public`, causing 2 harmless `about:srcdoc` CSP errors against strict `script-src 'self'; style-src 'self'`. Clean consoles require Cloudflare Pages, Vercel, or a paid Netlify plan.
- **Not verified in automated CLI:** Real-device testing (Android Chrome, Samsung Internet, iPhone Safari, 200% zoom, landscape), live Email/Sheet/Telegram delivery with real credentials, and legal sign-off by a lawyer / State Medical, Dental, or AYUSH Council.
- **Older Git history:** Commits `dd89ab7`, `e28fee3`, and `b8da53e` contain an old personal email address (see `FINAL-AUDIT.md` for `git filter-repo` instructions; history not rewritten).
