# Compliance Guide & Pre-Launch Checklists

> **Not legal advice.** Automated checks catch common prohibited words and missing structural fields only. Every clinic website must be reviewed and approved by the registered doctor and verified with a qualified legal/regulatory advisor before publishing.

## 1. Regulatory Context (NMC — 6 Oct 2026)

This template is designed around the **National Medical Commission (NMC) "Guidelines on Ethical Advertising and Public Communication" (dated 6 October 2026)**, which restrict self-promotion, unverified claims, inducements, testimonials, and misleading communication by registered medical practitioners.

For **dental** (`DENTAL_COUNCIL`) and **AYUSH** (`AYUSH`) sites, verify every requirement with the relevant State Council or a qualified professional — rules differ by council and state.

## 2. What the Automated Compliance Checker Covers

`scripts/check-compliance.mjs` reads `config/compliance-terms.json` and `config/images.json` and automatically checks:

- **Banned English & Hindi terms (word-boundary, case-insensitive):** superlatives (`best`, `top`, `leading`, `No. 1`, `most trusted`, `world-class`, `state-of-the-art`, `advanced`, `latest`, `सबसे अच्छा`, `सर्वश्रेष्ठ`, `नंबर 1`), guarantees/cures (`guaranteed`, `100%`, `miracle`, `cure`, `permanent cure`, `success rate`, `गारंटी`, `चमत्कार`, `पक्का इलाज`), painless claims (`painless`, `pain-free`, `दर्द रहित`, `बिना दर्द`), unverified stats (`happy patients`, `patients treated`, years of experience), reviews/testimonials/ratings (`testimonial`, `review`, `rating`, `before and after`, `नमूना प्रतिक्रियाएँ`, `पहले और बाद`), and inducements/urgency (`discount`, `offer`, `free`, `limited`, `hurry`, `छूट`, `ऑफर`, `मुफ्त`).
- **Forbidden features in HTML/schema:** `aggregateRating`, `"@type":"Review"`, testimonial/review-card/star-rating/before-after/countdown/referral-reward/social-proof classes or IDs, and patient counts.
- **Image source policy (`config/images.json`):** every image must declare `"client_photo"`, `"own_illustration"`, or `"none"`. Any `"ai"` or `"stock"` source fails client-mode builds.
- **Required doctor elements (client mode):** `doctor.name`, `doctor.qualifications`, `doctor.registrationCouncil`, `doctor.registrationNumber`, clinic address, phone, privacy grievance contact, informational disclaimer, emergency box, and `approval { approvedBy, approvedOn, version }`.
- **Opt-out rule:** Only explicit `data-compliance-ignore` blocks (used strictly for demo notices) are skipped. Never place marketing copy inside `data-compliance-ignore`.

## 3. What the Automated Checker Does NOT Cover

- Subtle implication, indirect superiority wording, or misleading context that avoids exact banned keywords.
- Accuracy of the doctor's actual registration number, qualifications, degrees, or speciality recognition with the State Medical / Dental / AYUSH Council.
- Accuracy of clinic timings, fees, emergency arrangements, or hospital names.
- Medical correctness of any specialty preset FAQ or service description.
- Third-party content outside the website (Google Business Profile posts, WhatsApp status messages, social media, printed pamphlets).
- Copyright, consent, or privacy compliance for any real photographs added later by the clinic.

## 4. Per-Regulator Checklist

### NMC / State Medical Council (`NMC_SMC`) — *verify with a professional*
- [ ] Doctor name, recognised qualifications, speciality, registration council, and registration number match the official register.
- [ ] "Verify on the official register" link points to the correct live register.
- [ ] Zero testimonials, reviews, star ratings, before/after photos, patient counts, or review solicitation widgets.
- [ ] Zero superiority, cure, guarantee, painless, discount, offer, or urgency wording (English and Hindi).
- [ ] Doctor photo (`SHOW_DOCTOR_PHOTO`) kept `false` unless explicitly approved as a verified factual `client_photo`.
- [ ] Clear emergency notice (`112` + nearest hospital) and informational-only disclaimer visible.
- [ ] Written sign-off stored in client config (`approval.approvedBy`, `approval.approvedOn`, `approval.version`).

### Dental Council (`DENTAL_COUNCIL`) — *verify with a professional*
- [ ] Verify wording against the **Revised Dentists (Code of Ethics) Regulations, 2014** and current NDC / State Dental Council circulars.
- [ ] State Dental Council name and registration number displayed on the doctor card and footer.
- [ ] Zero patient testimonials, before/after galleries, or unverified counts (e.g. "5,000+ patients").
- [ ] Factual services and hygiene standards only.

### AYUSH (`AYUSH`) — *verify with a professional*
- [ ] Verify rules with NCISM / NCH / applicable State AYUSH Council.
- [ ] Display exact stream, council name, and registration number.
- [ ] Verify whether any disease-name or therapeutic claims are restricted under applicable law (including Drugs and Magic Remedies Act).

## 5. Pre-Launch Sign-Off Steps

1. Fill real clinic config in `clients/<slug>.json` (never commit private client contact numbers to public Git).
2. Confirm every specialty preset service, checklist item, and FAQ is reviewed and edited by the doctor (replace draft status).
3. Run `npm run build:client -- <slug>` (must exit `0` with zero compliance errors).
4. Run `npm run check` (`lint:js`, `lint:css`, `lint:html`, `check:private`, `check:compliance`).
5. Complete and file signed `docs/CLIENT-APPROVAL.md` with the matching version string and date.
