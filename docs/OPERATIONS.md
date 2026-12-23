# Operations Runbook

## 1. New-Client Onboarding (< 2 Hours)
1. Collect all clinic data using `docs/ONBOARDING-FORM.md` (one row per clinic in CSV).
2. Run the one-command onboarding script (creates `clients/<slug>.json`, builds, runs compliance + private checks, prints go-live checklist):
   ```bash
   node scripts/new-client.mjs --csv=path/to/clinic.csv
   ```
   *(Real client files in `clients/*.json` are gitignored automatically; only `example.json` and `doctor-example.json` are committed.)*
3. For new dentist sites, use the **unified `doctor` template** with `"specialtyPreset": "dental"`, `"regulator": "DENTAL_COUNCIL"`, and `"theme": "dental_pine"`. *(The old standalone `dental` template in `site.config.json` is kept as **legacy** only.)*
4. Put real client photos (if approved) in `assets/source/` and run `npm run optimize:images`; keep `SHOW_DOCTOR_PHOTO=false` unless a verified `client_photo` is supplied.
5. Deploy **each client to its own dedicated Netlify site** (never share one site or form bucket across clinics):
   ```bash
   netlify deploy --prod --dir=dist --functions=netlify/functions
   ```
6. Enable Netlify Form detection on the client's site (**Forms → Enable form detection → Clear cache and deploy site**).
7. Configure **Email as the default alert channel** (Section 2 below), or also add Netlify's zero-code backup email notification (Section 3).
8. Submit one real test enquiry, confirm alert arrives with **no free-text medical notes**, and delete the test row.

## 2. Environment Variables (Netlify UI Only — Never Commit)

| Variable | Channel / Purpose | Required? | Notes |
|---|---|---|---|
| `SITE_TEMPLATE` | Build selector | Demo sites | Set `doctor` on the doctor demo site (see `netlify.doctor.toml`) |
| `SITE_LOCAL_CONFIG` | Build override | Optional | Path to external local override JSON |
| `SITE_URL` | Canonical / QR | Yes | Full HTTPS domain without trailing slash |
| `EMAIL_PROVIDER` | **Email (default)** | Default | `resend` (default), `brevo`, or `webhook` |
| `EMAIL_API_KEY` | **Email (default)** | If resend/brevo | API key from email provider |
| `EMAIL_FROM` | **Email (default)** | If email enabled | Verified sender email address |
| `EMAIL_TO` | **Email (default)** | If email enabled | Clinic reception/owner destination email |
| `EMAIL_WEBHOOK_URL` | **Email (default)** | If webhook | Custom mail-relay endpoint URL |
| `AGENCY_ALERT_EMAIL` | Fallback alert | Recommended | Receives PII-free `lead_id` if all channels fail |
| `SHEET_WEBHOOK_URL` | Google Sheet (optional) | Optional | Deployed Google Apps Script Web App URL |
| `SHEET_SECRET` | Google Sheet (optional) | Optional | Shared secret matching Apps Script property |
| `TELEGRAM_BOT_TOKEN` | Telegram (optional) | Optional | Bot token from `@BotFather` |
| `TELEGRAM_CHAT_ID` | Telegram (optional) | Optional | Owner/reception chat ID |
| `AGENCY_ALERT_CHAT_ID` | Fallback alert | Recommended | Agency Telegram chat ID (receives `lead_id` only) |
| `ENABLE_WHATSAPP_ALERT` | WA Cloud (optional) | Optional | Set `true` only when Meta Cloud API is configured |
| `WHATSAPP_*` | WA Cloud (optional) | If WA enabled | `API_TOKEN`, `PHONE_NUMBER_ID`, `OWNER_WHATSAPP_NUMBER`, `TEMPLATE_NAME`, `TEMPLATE_LANG` |

## 3. Zero-Code Backup Email Notification (Netlify UI)
1. Open the client's site in **Netlify Dashboard**.
2. Click **Forms** → **doctor-appointment** (or **appointment**) → **Form notifications**.
3. Click **Add notification** → **Email notification**.
4. Select **Event:** `New form submission`, enter clinic email + agency email, and **Save**.

## 4. Analytics (Cookie-Free)
Set `tracking` in the client config JSON (`default: "none"`):
- **Cloudflare Web Analytics (`"cloudflare"`):** `{ "provider": "cloudflare", "siteId": "<beacon-token>" }` — script loads from `https://static.cloudflareinsights.com/beacon.min.js`; CSP automatically permits `static.cloudflareinsights.com` (`script-src`) and `cloudflareinsights.com` (`connect-src`).
- **Umami (`"umami"`):** `{ "provider": "umami", "host": "https://analytics.example.com", "siteId": "<website-id>" }`.
- **Plausible (`"plausible"`):** `{ "provider": "plausible", "host": "https://plausible.io", "siteId": "<domain>" }`.

All providers honour browser Do Not Track (`DNT`) and set zero cookies.

## 5. Deploying the Doctor Demo as a Second Netlify Site
A dedicated config file is provided at **`netlify.doctor.toml`**:
- **Option A (GitHub auto-deploy — recommended):** Create a second Netlify site linked to the same GitHub repo, leave default `netlify.toml`, and set Environment Variable **`SITE_TEMPLATE = doctor`** plus **`SITE_URL = https://<your-doctor-site>.netlify.app`**, `PHONE_E164`, `WHATSAPP_NUMBER`, and `DEMO_EMAIL`.
- **Option B (CLI deploy):** Build locally (`npm run build:doctor:demo` with your local env vars) and deploy via `netlify deploy --prod --dir=dist --functions=netlify/functions`.

## 6. Weekly 5-Minute Delivery Check
1. Compare **Netlify → Forms** count for the last 7 days against delivered email alerts (and Google Sheet rows, if enabled).
2. Check **Netlify → Logs → Functions → submission-created** for `"failed"` status (logs contain `lead_id` and status only — never PII or message text).
3. If counts mismatch, verify `EMAIL_API_KEY` / `EMAIL_FROM` / `EMAIL_TO` (or `SHEET_SECRET`) and redeploy.

## 7. Monthly Backup, Rollback & DNS
- **Monthly export:** **Netlify → Forms → Download CSV**; archive privately outside Git.
- **Rollback:** **Netlify → Deploys →** select the previous healthy deploy → **Publish deploy**.
- **Domain & DNS:** The client always owns their registrar account. Add custom domain in Netlify and point apex `A` (`75.2.60.5`) and `www` `CNAME` (`<site>.netlify.app`).
