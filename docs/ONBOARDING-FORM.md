# Clinic Onboarding Form (Field Collection Guide)

> **Standalone page policy:** Each clinic is built and delivered as an **independent standalone website** (`clients/<slug>.json`). Do **not** build a public directory with rankings, ratings, "top" lists, or featured/paid placement. If an index page is ever needed internally or publicly, it must list clinics **alphabetically with an area filter only**, zero paid/promoted slots, and a plain transparent note stating how clinics are listed.

Use one CSV row per clinic when collecting data for `scripts/onboarding-to-config.mjs`:

```bash
node scripts/onboarding-to-config.mjs --csv=path/to/clinics.csv
```

> **Privacy note:** Never commit real filled client CSVs or `clients/<slug>.json` containing personal contact details to public Git repositories. Keep them private outside the repo or inside gitignored `clients/`.

---

## Complete Field List

| CSV Column | JSON Path | Required? | Who Must Confirm | Format / Notes |
|---|---|---|---|---|
| `slug` | *(filename)* | **Yes** | Agency | Lowercase slug, e.g. `verma-clinic-bettiah` |
| `establishment_type` | `establishmentType` | Optional | Doctor | `clinic` (default) or `nursing_home` |
| `regulator` | `regulator` | Optional | Doctor | `NMC_SMC` (default), `DENTAL_COUNCIL`, or `AYUSH` |
| `specialty_preset` | `specialtyPreset` | Optional | Doctor | One of 9 presets: `general_physician`, `paediatrics`, `gynaecology_obstetrics`, `dermatology`, `dental`, `ent`, `eye`, `orthopaedics_physio`, `homeopathy_ayush` |
| `theme` | `theme` | Optional | Doctor | `editorial` (default indigo/amber) or `dental_pine` (linen/pine/terracotta) |
| `site_url` | `SITE_URL` | Live only | Agency | Full HTTPS URL without trailing slash |
| `content_updated_on` | `contentUpdatedOn` | **Yes** | Doctor + Reception | `YYYY-MM-DD`; client build **fails if older than 120 days** |
| `clinic_name` | `clinic.name` | **Yes** | Doctor | Exact registered clinic name |
| `clinic_name_hi` | `clinic.nameHi` | Optional | Reception | Hindi clinic name |
| `address` | `clinic.address` | **Yes** | Reception | Full street/area address |
| `address_hi` | `clinic.addressHi` | Optional | Reception | Hindi address |
| `landmark` | `clinic.landmark` | Optional | Reception | Nearby local landmark |
| `landmark_hi` | `clinic.landmarkHi` | Optional | Reception | Hindi landmark |
| `directions_en` | `clinic.directionsEn` | Optional | Reception | Plain step-by-step landmark directions (EN) |
| `directions_hi` | `clinic.directionsHi` | Optional | Reception | Plain step-by-step landmark directions (HI) |
| `area` / `district` / `city` / `state` | `AREA`/`DISTRICT`/`CITY`/`STATE` | Optional | Reception | Local city/area metadata |
| `pin` | `clinic.pin` | **Yes** | Reception | 6-digit PIN code |
| `reception_phone` | `clinic.contacts.reception.number` | **Yes** | Reception | Primary tap-to-call reception number |
| `whatsapp_phone` | `clinic.contacts.whatsapp.number` | Optional | Reception | Appointment-only WhatsApp number (defaults to reception) |
| `emergency_phone` | `clinic.contacts.emergency.number` | Optional | Reception | Shown only if configured |
| `ambulance_available` | `clinic.ambulance.available` | Optional | Reception | `true` / `false` |
| `ambulance_number` | `clinic.ambulance.number` | If available | Reception | Direct ambulance tap-to-call number |
| `ambulance_provider` | `clinic.ambulance.provider` | Optional | Reception | Shown if `available=false`: *"Ambulance is arranged through `<provider>`."* |
| `ambulance_note` | `clinic.ambulance.note` | Optional | Reception | Factual note: own vs arranged |
| `doctor1_name`..`doctor3_name` | `doctors[0..2].name` | `doctor1` **Yes** | Doctor | Up to 3 doctors supported (plus `doctor{n}_qualifications`, `doctor{n}_speciality`, `doctor{n}_council`, `doctor{n}_reg_number`, `doctor{n}_languages`, `doctor{n}_years`, `doctor{n}_show_years`) |
| `experience_verified_by` | `approval.experienceVerifiedBy` | If `show_years=true` | Doctor | Required whenever any doctor sets `show_years=true` |
| `services` | `services[]` | Optional | Doctor | Semicolon-separated `Name~Description` (overrides preset services) |
| `hero_photo` / `clinic_photo` / `doctor_photo` | `media.*` | Optional | Doctor | Real client photo paths only (no AI/stock) |
| `photo_consent` | `media.photoConsent` | If any photo set | Doctor | Must be `true` when any photo column is filled |
| `sched_mon`..`sched_sun` | `schedule[]` | **Yes** (live) | Reception | Per-day entries: `09:30-13:30~Main Clinic~Morning OPD; 17:00-20:00~Main Clinic~Evening OPD` (or `closed`) |
| `closed_days` | `closedDays[]` | Optional | Reception | Semicolon-separated, e.g. `Sunday` |
| `holidays` | `holidays[]` | Optional | Reception | Semicolon-separated upcoming holiday dates |
| `consultation_fee` | `feeList[0]` (`Consultation`) | **Yes** | Doctor + Reception | Exact amount, e.g. `₹300` |
| `consultation_fee_note` | `feeList[0].note` | Optional | Reception | Factual note (no discounts/packages) |
| `follow_up_fee` | `feeList[1]` (`Follow-up`) | **Yes** | Doctor + Reception | Exact amount & rule, e.g. `₹150` |
| `follow_up_fee_note` | `feeList[1].note` | Optional | Reception | e.g. `Within 7 days with prescription` |
| `extra_fees` | `feeList[2+]` | Optional | Doctor + Reception | Semicolon-separated `Service~Fee~Note` |
| `fees_last_updated` | `feesLastUpdated` | **Yes** | Reception | `YYYY-MM-DD` (displayed under fee table) |
| `payment_modes` | `fees.payments[]` | Optional | Reception | Semicolon-separated, e.g. `Cash; UPI` |
| `cancellation_note` | `fees.cancellation` | Optional | Reception | Rescheduling/cancellation rule |
| `accepted_schemes` | `acceptedSchemes[]` | Optional | **Doctor + Reception** | Semicolon-separated `Scheme~ConfirmedBy~YYYY-MM-DD~Note` (entries missing confirmation are hidden!) |
| `facility_lab` / `facility_lab_note` | `facilities.lab` | Optional | Reception | `true`/`false` + factual note (`false` items never displayed) |
| `facility_xray` / `facility_xray_note` | `facilities.xray` | Optional | Reception | `true`/`false` + factual note |
| `facility_usg` / `facility_usg_note` | `facilities.usg` | Optional | Reception | `true`/`false` + factual note |
| `facility_pharmacy` / `facility_pharmacy_note` | `facilities.pharmacy` | Optional | Reception | `true`/`false` + factual note |
| `facility_beds` / `facility_beds_note` | `facilities.beds` | Optional | Reception | `true`/`false` + factual note |
| `facility_icu` / `facility_icu_note` | `facilities.icu` | Optional | Doctor | `true`/`false` + factual note |
| `facility_parking` / `facility_parking_note` | `facilities.parking` | Optional | Reception | `true`/`false` + factual note |
| `facility_wheelchair` / `facility_wheelchair_note` | `facilities.wheelchairAccess` | Optional | Reception | `true`/`false` + factual note |
| `facility_ground_floor` / `facility_ground_floor_note` | `facilities.groundFloorAccess` | Optional | Reception | `true`/`false` + factual note |
| `facility_female_doctor` / `facility_female_doctor_note` | `facilities.femaleDoctorAvailable` | Optional | Doctor | `true`/`false` + factual note |
| `fasting_instructions` | `beforeYouCome.fastingInstructions[]` | Optional | Doctor | Semicolon-separated `Test~Instructions` |
| `first_visit_note` | `beforeYouCome.firstVisitNote` | Optional | Reception | What first-time visitors should expect |
| `follow_up_note` | `beforeYouCome.followUpNote` | Optional | Reception | What to carry on follow-up visits |
| `emergency_service_available` | `emergency.isEmergencyService` | Optional | Doctor | `true` / `false` |
| `emergency_hours` | `emergency.hours` | **Yes** | Doctor + Reception | `24x7` or specific hours / `"Not a 24x7 emergency clinic"` |
| `emergency_available_services` | `emergency.availableServices` | **Yes** | Doctor | Plain factual summary of what emergency care is available |
| `emergency_nearest_hospital` | `emergency.nearestHospital` | **Yes** | Reception | Nearest emergency hospital name |
| `grievance_contact` | `privacy.grievanceContact` | **Yes** | Doctor | Email for DPDP privacy/deletion requests |
| `retention_months` | `privacy.retentionMonths` | Optional | Doctor | Default `12` |
| `approved_by` | `approval.approvedBy` | **Yes** | **Doctor** | Name of doctor signing off (not shown publicly) |
| `approved_on` | `approval.approvedOn` | **Yes** | **Doctor** | `YYYY-MM-DD` sign-off date |
| `approval_version` | `approval.version` | **Yes** | **Doctor** | Matches `docs/CLIENT-APPROVAL.md` |
| `agency_name` / `agency_email` | `agency.*` | Optional | Agency | Website maintainer credit |
