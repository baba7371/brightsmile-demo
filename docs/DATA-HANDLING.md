# Data Handling Summary

> **Important:** This document is an operational summary only and is **not legal advice**. Verify final privacy terms and DPDP Act, 2023 compliance with a qualified legal advisor before launching a live clinic site.

## 1. Data Flow
1. Visitor voluntarily enters name, phone number, optional scheduling preferences, and ticks the **unchecked DPDP consent box**.
2. Browser submits the form over HTTPS to **Netlify Forms** (with hidden UTM attribution, language, policy version, and consent timestamp).
3. Netlify triggers `submission-created.mjs`, which normalises the phone number, creates a `lead_id`, strips/truncates fields, logs **no PII** (only `lead_id` + per-channel status), and forwards to enabled channels:
   - **Google Sheets** (via Apps Script with shared secret)
   - **Telegram** (instant clinic desk notification, if enabled)
   - **WhatsApp Cloud API** (owner template alert, OFF by default)
4. Maps load **only on click** (click-to-load facade). Fonts are **self-hosted** (zero external font calls).

## 2. Processors
- **Netlify** — static hosting, form capture, event function execution.
- **Google LLC** — Google Sheets (lead storage) & Google Maps (only if visitor clicks Load Map).
- **Telegram** — instant owner alert (when enabled).
- **Meta** — WhatsApp Cloud API (only when explicitly enabled).
- **Analytics** — cookieless aggregate only (`umami` or `plausible`) when configured; default is `none`.

## 3. Retention (Default: 12 Months)
- Unbooked enquiries are retained for up to **12 months** (configurable via `privacy.retentionMonths` in `site.config.json`) and then deleted from Netlify Forms and archived/removed from the Google Sheet.
- Patients who book become subject to the clinic's own clinical record-keeping rules.

## 4. Access, Correction & Deletion Requests
1. Visitor contacts the grievance email listed on `/privacy.html`.
2. Verify identity using the phone number submitted.
3. Locate the row by phone or `lead_id` in Google Sheets and Netlify Forms.
4. Correct or delete within a reasonable timeframe and confirm completion to the requester.

## 5. Breach / Misdelivery Contact
If a token, Sheet URL, or lead list is suspected exposed:
1. Rotate `SHEET_SECRET`, redeploy Apps Script, rotate `TELEGRAM_BOT_TOKEN`, and update Netlify UI env vars immediately.
2. Notify the clinic owner/grievance contact promptly.
3. Review Netlify Function logs and Google Sheet sharing permissions.
