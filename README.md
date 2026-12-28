# Dental Clinic Static Website (Bettiah, Bihar)

A fast, mobile-first, bilingual (English / Hindi) informational website for a **single dental clinic**, built from plain HTML, CSS, vanilla JS, a dental config (`site.dental.config.json` for demo, `clients/<slug>.json` for a real clinic), and one Netlify Function (`netlify/functions/submission-created.mjs`).

- **Default regulator:** National Dental Commission / State Dental Council (**verify with State Dental Council**)
- **Register link (`registerUrl`):** Confirm the official register URL in `site.dental.config.json` / `clients/<slug>.json` before going live (currently set to `https://dciindia.gov.in/` in the demo config — **confirm before launch**).
- **Demo location:** Bettiah, West Champaran, Bihar 845438
- **Hosting model:** Static files (`dist/`) + Netlify Forms + one serverless function (the clinic owner never logs into Netlify).

---

## Quick Start

```bash
npm install
npm run build:dental:demo            # builds demo into dist/ (uses site.dental.config.json)
npm run check                        # eslint + stylelint + htmlhint + check:private + check:compliance
npm test                             # compliance, client-isolation, og-cover, holiday/404, and function tests
npm run build:client -- <slug>       # reads clients/<slug>.json ONLY (ignores local demo overrides & contact env vars)
npm run optimize:images              # optional: converts assets/source/* photos + generates og-cover.jpg
npm run test:lead                    # DRY_RUN test of submission-created.mjs (redacted output)
```

> **Note:** For real demo contact details, create gitignored **`site.dental.config.local.json`** (or set `SITE_LOCAL_CONFIG`). **Client mode (`--mode=client`) strictly ignores `site.*.config.local.json` and contact env vars.** Never commit real phone numbers, emails, tokens, or webhook URLs.

> **Netlify build safety:** `netlify.toml` runs `node scripts/build.mjs`, which defaults to `BUILD_MODE=client` and **fails unless `BUILD_MODE=client` + `CLIENT_SLUG=<slug>` are set** (or `BUILD_MODE=demo` is explicitly set on a demo preview site).

---

## Archived Files

Non-dental presets, doctor configs, and the retired legacy dental template live under `/archive/`:
- `archive/presets/` — non-dental specialty presets
- `archive/configs/` — `site.doctor.config.json`, legacy `site.config.json`, `netlify.doctor.toml`, `doctor-example.json`
- `archive/legacy-template/` — retired `src/`, `css/style.css`, `js/main.js`

---

## Environment Variables (Netlify UI → Site configuration → Environment variables)

- **Default clinic email alert:** `EMAIL_PROVIDER` (`resend` | `brevo` | `webhook`), `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_TO` (or `EMAIL_WEBHOOK_URL`)
- **Optional Google Sheet:** `SHEET_WEBHOOK_URL`, `SHEET_SECRET` (`docs/google-apps-script.gs`)
- **Optional Telegram alert:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
- **Failure / zero-channel alert (PII-free):** `AGENCY_ALERT_CHAT_ID` or `AGENCY_ALERT_EMAIL`
- **Optional WhatsApp Cloud API (OFF unless `ENABLE_WHATSAPP_ALERT=true`):** `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `OWNER_WHATSAPP_NUMBER`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG`

---

## Documentation
- [docs/CLIENT-HANDOVER.md](docs/CLIENT-HANDOVER.md) — Plain English + Hindi dental clinic owner guide
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — Onboarding, env vars, sender verification, domain/DNS, updates, plan limits
- [docs/SERVICE-NOTES.md](docs/SERVICE-NOTES.md) — Terms & contract points *(not legal advice)*
- [docs/ONBOARDING-FORM.md](docs/ONBOARDING-FORM.md) & [docs/ONBOARDING-README.md](docs/ONBOARDING-README.md) — CSV onboarding fields and example row
- [docs/DATA-HANDLING.md](docs/DATA-HANDLING.md) — Data flow, retention, deletion *(not legal advice)*
- [docs/monthly-report-template.md](docs/monthly-report-template.md) — Monthly appointment requests summary template
- [STATUS.md](STATUS.md) — Current step log and verified results

> The previous local `scripts/run-lighthouse.mjs` wrapper has been removed because it is unreliable on this host; run Lighthouse CLI directly against a deployed URL when benchmarking.
