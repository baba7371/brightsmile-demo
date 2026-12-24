# Onboarding CSV Guide (`onboarding.csv`)

Use the blank header file [`onboarding.csv`](../onboarding.csv) to collect one clinic per row, then run:

```bash
node scripts/new-client.mjs --csv=path/to/filled-onboarding.csv
```

> **Privacy:** Never commit a filled CSV with real clinic phone numbers or emails to Git. Keep filled CSVs outside the repo.

## Example Synthetic Row

| Column | Example Value |
|---|---|
| `slug` | `sample-clinic-bettiah` |
| `theme` | `editorial` *(or `dental_pine` for dentists)* |
| `establishment_type` | `clinic` *(or `nursing_home`)* |
| `regulator` | `NMC_SMC` *(or `DENTAL_COUNCIL` / `AYUSH`)* |
| `specialty_preset` | `general_physician` *(see full 9-preset list in `docs/ONBOARDING-FORM.md`)* |
| `content_updated_on` | `2026-12-24` |
| `clinic_name` | `Sample Medical Clinic` |
| `address` / `pin` | `Main Road, Bettiah` / `845438` |
| `reception_phone` | `+910000000000` *(placeholder example only)* |
| `doctor1_name` | `Dr. Example Name` |
| `doctor1_qualifications` | `MBBS; MD (General Medicine)` |
| `doctor1_council` | `Bihar Council of Medical Registration` |
| `doctor1_reg_number` | `BR-00000` *(real number required in client mode; `SAMPLE-` fails!)* |
| `services` | `General Consultation~Routine adult check-up; Follow-up~BP and sugar review` |
| `hero_photo` / `clinic_photo` / `doctor_photo` | *(leave blank unless client supplies real photo)* |
| `photo_consent` | `true` *(required if ANY photo column is filled)* |
| `sched_mon` | `09:30-13:30~Main Clinic~Morning OPD; 17:00-20:00~Main Clinic~Evening OPD` |
| `sched_sun` | `closed` |
| `consultation_fee` / `follow_up_fee` | `₹300` / `₹150` |
| `fees_last_updated` | `2026-12-24` |
| `emergency_hours` | `OPD hours only (not 24x7)` |
| `emergency_available_services` | `Outpatient advice only` |
| `emergency_nearest_hospital` | `GMCH Bettiah` |
| `grievance_contact` | `privacy@clinic.example` |
| `approved_by` / `approved_on` / `approval_version` | `Dr. Example Name` / `2026-12-24` / `v1.0` |
