# Service Notes & Engagement Terms

> **Not legal advice — have a lawyer review the contract** before signing with any paying doctor, clinic, or nursing home.

## 1. Flat-Fee Only (No Per-Patient or Per-Request Pay)
- Fees are charged as a **flat setup fee** and/or **flat periodic hosting & maintenance fee** only.
- There is **no** commission, referral fee, percentage share, per-patient charge, or per-appointment-request charge of any kind.

## 2. Key Contract Points to Include *(review with a lawyer)*
- **Price:** Fixed setup fee + fixed annual/monthly maintenance fee stated clearly in INR (inclusive/exclusive of applicable taxes).
- **Term:** Initial service period (e.g., 12 months from go-live date).
- **Renewal:** Manual or auto-renewal notice window (e.g., 30 days' prior reminder before expiry).
- **Termination:** Either party may terminate with written notice (e.g., 30 days); clarify refund/pro-rata rules for prepaid periods.
- **Third-party costs:** Explicitly state whether the **domain name**, paid Netlify/Cloudflare plan, paid email provider, or SMS/WhatsApp API charges are paid directly by the clinic.
- **Update turnaround:** Routine content updates (timings, fees, holidays) within **2 business days**; urgent closure/emergency-number updates **same business day**.
- **Suspension on non-payment:** Written reminder schedule (e.g., 7 days and 14 days overdue) before pausing maintenance or hosting — keep a data export available for the clinic.
- **Data processor roles & breach notification:** Clinic acts as Data Fiduciary under DPDP Act 2023; website maintainer acts as technical setup/service provider only. Agree on prompt notification window (e.g., within 48 hours of becoming aware of a security incident affecting stored appointment requests).
- **Sheet & data ownership:** The clinic **owns** the Google Sheet (`Appointment Requests` tab), domain registrar account, real photographs, signed approvals, and appointment request exports.

## 3. Content Responsibility
- The registered doctor / clinic owner is responsible for verifying and approving every word, fee, schedule, qualification, registration number, photograph, and educational note before launch.
- Specialty presets in `/presets` are **draft informational starting points only** — the developer does **not** author medical advice, diagnoses, treatment promises, or medical claims.
- Every launch and update should match a signed `docs/CLIENT-APPROVAL.md` and `approval` object stored in client config.

## 4. Included vs Excluded
**Included:** Fast static clinic site (`doctor` template, `editorial` or `dental_pine` theme), English/Hindi toggle, A+ text size, grouped OPD schedule, Quick facts strip, sticky jump chips, fee table, icon-free facilities list, printable Before-You-Come planner, A5 QR clinic card, click-to-load map, Privacy Policy, DPDP-style consent checkbox, appointment-request email delivery setup, and automated compliance checks.

**Excluded:** Legal compliance opinions, medical writing, paid ads, patient reviews/testimonials, before/after galleries, or electronic medical record / diagnosis storage.
