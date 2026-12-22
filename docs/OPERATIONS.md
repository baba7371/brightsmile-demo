# Operations Runbook

## 1. New-Client Onboarding (< 2 Hours)
1. Copy `clients/example.json` to `clients/<slug>.json` *(gitignored automatically)*.
2. Fill real clinic values: name, Bettiah/city/district/state/pincode, phone E.164, WhatsApp digits, email, hours, doctor Reg. No. / specialisation / languages, `geo.lat` & `geo.lng`, GBP URL, `agency.name` & `agency.email`, and `SITE_URL`.
3. Put client photos in `assets/source/` (`hero-dental.jpg`, `clinic-interior.jpg`, `doctor-avatar.jpg`) and run `npm run optimize:images`.
4. Run `npm run build:client -- <slug>`. Build **fails** if any `[BRACKET]`, `.example`, or `YOUR NUMBER` remains.
5. Create the client's Google Sheet and paste `docs/google-apps-script.gs`. Run `setupLeadSheet()` once, store `SHEET_SECRET` in Script Properties, and deploy as Web App.
6. Set Netlify environment variables (table below) and deploy from CLI:
   ```bash
   netlify deploy --prod --dir=dist --functions=netlify/functions
   ```
7. Enable zero-code backup email notification: **Netlify Dashboard → Site configuration → Forms → Form notifications → Add notification → Email notification** → enter *client email + agency email* → save.
8. Submit one test lead and confirm receipt in: Netlify Forms, Google Sheet, Telegram (or email). Delete the test row afterward.

## 2. Environment Variables (Netlify UI Only — Never Commit)

| Variable | Required? | Purpose |
|---|---|---|
| `SITE_LOCAL_CONFIG` | Demo deploys | Optional path to external local override JSON |
| `SITE_URL` | Yes | Canonical HTTPS domain without trailing slash |
| `SHEET_WEBHOOK_URL` | Sheet channel | Deployed Google Apps Script Web App URL |
| `SHEET_SECRET` | Sheet channel | Random shared secret matching Apps Script property |
| `TELEGRAM_BOT_TOKEN` | Telegram channel | Bot token from `@BotFather` |
| `TELEGRAM_CHAT_ID` | Telegram channel | Owner/reception chat ID |
| `AGENCY_ALERT_CHAT_ID` | Recommended | Agency chat ID for PII-free failure alerts |
| `ENABLE_WHATSAPP_ALERT` | Optional | Set `true` only when Meta Cloud API is configured |
| `WHATSAPP_API_TOKEN` | If WA enabled | Meta permanent system user token |
| `WHATSAPP_PHONE_NUMBER_ID` | If WA enabled | Meta sender phone number ID |
| `OWNER_WHATSAPP_NUMBER` | If WA enabled | Owner number (`91XXXXXXXXXX`) |
| `WHATSAPP_TEMPLATE_NAME` | If WA enabled | Approved Meta utility template name |
| `WHATSAPP_TEMPLATE_LANG` | If WA enabled | Template language code (default `en`) |

## 3. Zero-Code Default Email Alert (C5)
1. Open the site in **Netlify Dashboard**.
2. Click **Forms** → **appointment** → **Settings and usage** (or **Site configuration → Forms → Form notifications**).
3. Click **Add notification** → **Email notification**.
4. Select **Event:** `New form submission`.
5. Set **Email to notify:** `<client email>` (add a second notification for `<agency email>`).
6. Select **Form:** `appointment` → **Save**.

## 4. Weekly 5-Minute Delivery Check
1. Open **Netlify → Forms → appointment** and note submissions from the last 7 days.
2. Open the client's Google Sheet (`Leads` tab) and compare row count for the same 7 days.
3. Check **Netlify → Logs → Functions → submission-created** for any `"failed"` channel status (logs contain `lead_id` only, no PII).
4. If counts mismatch, check Apps Script **Executions** log and confirm `SHEET_SECRET` matches.

## 5. Monthly Backup & Rollback
- **Monthly form export:** **Netlify → Forms → appointment → Download CSV**; archive privately outside Git.
- **Rollback:** **Netlify → Deploys →** pick the last healthy deploy → **Publish deploy**. Instant revert with no rebuild.

## 6. Domain & DNS (Client Owns the Registrar Account)
- Ask the client to keep their GoDaddy/Namecheap/Cloudflare registrar account under their own login and invite you as a delegate if needed.
- Add domain in **Netlify → Domain management → Add custom domain**.
- Create the DNS records Netlify displays: Apex `A` record (`75.2.60.5`) and `www` `CNAME` (`<site>.netlify.app`).
- Verify HTTPS certificate auto-provisions and enable apex canonical redirect.

## 7. If `submission-created` Fails
1. **No leads are lost:** Netlify Forms stores every verified submission even if the function fails.
2. Re-read `AGENCY_ALERT_CHAT_ID` alert (contains `lead_id`).
3. Manually call the lead from Netlify Forms (or rely on the zero-code email notification).
4. Check Netlify Function logs for `failed` channel (`google_sheet`, `telegram`, `whatsapp_cloud`).
5. Fix the expired token / rotated Apps Script URL in **Netlify UI → Environment variables** and redeploy.
