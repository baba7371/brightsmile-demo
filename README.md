# BrightSmile Dental Care — Static Clinic Website & Lead Pipeline

A fast, mobile-first, bilingual (English / Hindi) clinic website built from plain HTML, CSS, vanilla JS, a single config (`site.config.json`), and one Netlify Function (`netlify/functions/submission-created.mjs`).

- **Demo location:** Bettiah, West Champaran, Bihar 845438
- **Hosting model:** Static files (`/dist`) + Netlify Forms + one serverless function (the clinic owner **never** logs into Netlify).

---

## Quick Start

```bash
npm install
npm run check          # eslint + stylelint + htmlhint + check-private
npm run optimize:images
npm run build:demo     # fails if phone/WhatsApp/email are still placeholders
npm run build:client -- <slug>   # reads clients/<slug>.json; fails on any placeholder
npm run test:lead      # DRY_RUN test of submission-created.mjs (redacted output)
```

For real demo values, create gitignored **`site.config.local.json`** (or set `SITE_LOCAL_CONFIG=/path/outside/repo.json`). Never commit real phone numbers, emails, tokens, or webhook URLs.

---

## Deploy via Netlify CLI (No GitHub Required)

```bash
npm run build:demo
netlify deploy --prod --dir=dist --functions=netlify/functions
```

*(For a real client, run `npm run build:client -- <slug>` first.)*

### Environment Variables (Set in Netlify UI → Site configuration → Environment variables)
- `SITE_URL` — Live HTTPS URL (no trailing slash)
- `SHEET_WEBHOOK_URL`, `SHEET_SECRET` — Google Apps Script receiver (`docs/google-apps-script.gs`)
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — Instant owner alert
- `AGENCY_ALERT_CHAT_ID` — PII-free failure alert if all channels fail
- Optional WhatsApp Cloud API (OFF unless `ENABLE_WHATSAPP_ALERT=true`): `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `OWNER_WHATSAPP_NUMBER`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG`

---

## Documentation
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — <2hr onboarding, env vars, zero-code email alert click path, weekly check, rollback, DNS
- [docs/CLIENT-HANDOVER.md](docs/CLIENT-HANDOVER.md) — Plain English + Hindi owner guide
- [docs/DATA-HANDLING.md](docs/DATA-HANDLING.md) — Data flow, processors, 12-month retention, deletion, breach contact *(not legal advice)*
- [docs/test-checklist.md](docs/test-checklist.md) — Real-device QA checklist
- [docs/monthly-report-template.md](docs/monthly-report-template.md) — Monthly report + Google Sheet formulas
- [docs/hindi-review.md](docs/hindi-review.md) — All Hindi UI strings for manual review
- [FINAL-AUDIT.md](FINAL-AUDIT.md) — Final engineering & measurement audit
