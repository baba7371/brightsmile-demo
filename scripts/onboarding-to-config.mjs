#!/usr/bin/env node
/**
 * Converts a filled clinic onboarding CSV (one row per clinic) into clients/<slug>.json.
 * Supports up to 3 doctors (doctor1_*, doctor2_*, doctor3_* or legacy doctor_*),
 * custom services (Name~Description), photo columns with mandatory photo_consent,
 * and per-day schedule columns (sched_mon..sched_sun) or legacy schedule column.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function parseCsv(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
}

const toBool = (v) => /^(true|yes|1|y)$/i.test(String(v || '').trim());
const splitList = (v) =>
  String(v || '')
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter(Boolean);

const DAY_DEFS = [
  { col: 'sched_sun', name: 'Sunday', idx: 0 },
  { col: 'sched_mon', name: 'Monday', idx: 1 },
  { col: 'sched_tue', name: 'Tuesday', idx: 2 },
  { col: 'sched_wed', name: 'Wednesday', idx: 3 },
  { col: 'sched_thu', name: 'Thursday', idx: 4 },
  { col: 'sched_fri', name: 'Friday', idx: 5 },
  { col: 'sched_sat', name: 'Saturday', idx: 6 },
];

const DAY_MAP = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

function parseScheduleFromRow(row) {
  const perDay = [];
  for (const d of DAY_DEFS) {
    const raw = String(row[d.col] || '').trim();
    if (!raw || /^closed$/i.test(raw)) continue;
    // Format per entry: "09:30-13:30~Main Clinic~Morning OPD; 17:00-20:00~Main Clinic~Evening OPD"
    for (const part of raw.split(';').map((s) => s.trim()).filter(Boolean)) {
      const [range, venue, notes] = part.split('~').map((s) => (s || '').trim());
      const [start, end] = String(range || '').split('-').map((s) => (s || '').trim());
      if (!start || !end) continue;
      perDay.push({
        weekday: d.name,
        weekdayIdx: d.idx,
        venue: venue || 'Main Clinic',
        start,
        end,
        notes: notes || '',
      });
    }
  }
  if (perDay.length) return perDay;

  // Legacy single schedule column fallback: "Monday~Main Clinic~09:30~13:30~OPD"
  return splitList(row.schedule).map((entry) => {
    const cols = entry.split('~');
    const weekday = (cols[0] || '').trim();
    return {
      weekday,
      weekdayIdx: DAY_MAP[weekday.toLowerCase()] ?? 1,
      venue: (cols[1] || 'Main Clinic').trim(),
      start: (cols[2] || '10:00').trim(),
      end: (cols[3] || '14:00').trim(),
      notes: (cols[4] || '').trim(),
    };
  });
}

function parseDoctors(row) {
  const docs = [];
  for (const n of [1, 2, 3]) {
    const name = String(row[`doctor${n}_name`] || '').trim();
    if (!name) continue;
    docs.push({
      name,
      qualifications: splitList(row[`doctor${n}_qualifications`]),
      speciality: String(row[`doctor${n}_speciality`] || '').trim() || 'General Physician',
      registrationCouncil: String(row[`doctor${n}_council`] || '').trim(),
      registrationNumber: String(row[`doctor${n}_reg_number`] || '').trim(),
      languages: splitList(row[`doctor${n}_languages`] || 'English; Hindi'),
      yearsInPractice: row[`doctor${n}_years`] ? Number(row[`doctor${n}_years`]) : null,
      showYears: toBool(row[`doctor${n}_show_years`]),
    });
  }
  if (docs.length) return docs;

  // Legacy single-doctor columns fallback
  if (String(row.doctor_name || '').trim()) {
    return [
      {
        name: row.doctor_name,
        qualifications: splitList(row.qualifications),
        speciality: row.speciality || 'General Physician',
        registrationCouncil: row.registration_council || '',
        registrationNumber: row.registration_number || '',
        languages: splitList(row.languages || 'English; Hindi'),
        yearsInPractice: null,
        showYears: false,
      },
    ];
  }
  return [];
}

function parseServices(raw) {
  return splitList(raw)
    .map((entry) => {
      const [name, description, nameHi, descriptionHi] = entry.split('~').map((s) => (s || '').trim());
      if (!name) return null;
      return {
        name,
        description: description || '',
        ...(nameHi ? { nameHi } : {}),
        ...(descriptionHi ? { descriptionHi } : {}),
      };
    })
    .filter(Boolean);
}

function parseAcceptedSchemes(raw) {
  return splitList(raw)
    .map((entry) => {
      const [name, confirmedBy, confirmedOn, note] = entry.split('~').map((s) => (s || '').trim());
      if (!name || !confirmedBy || !confirmedOn) return null;
      return { name, confirmedBy, confirmedOn, note: note || '' };
    })
    .filter(Boolean);
}

function parseFasting(raw) {
  return splitList(raw)
    .map((entry) => {
      const [test, instructions] = entry.split('~').map((s) => (s || '').trim());
      if (!test || !instructions) return null;
      return { test, instructions };
    })
    .filter(Boolean);
}

const REQUIRED_BASE_COLUMNS = [
  'slug',
  'clinic_name',
  'address',
  'pin',
  'reception_phone',
  'consultation_fee',
  'follow_up_fee',
  'fees_last_updated',
  'content_updated_on',
  'emergency_hours',
  'emergency_available_services',
  'emergency_nearest_hospital',
  'grievance_contact',
  'approved_by',
  'approved_on',
  'approval_version',
];

export function rowToDoctorConfig(row) {
  const missing = REQUIRED_BASE_COLUMNS.filter((col) => !String(row[col] || '').trim());
  const doctors = parseDoctors(row);

  if (!doctors.length) {
    missing.push('doctor1_name (or doctor_name)');
  } else {
    doctors.forEach((d, idx) => {
      const tag = idx === 0 && !row.doctor1_name ? 'doctor' : `doctor${idx + 1}`;
      if (!d.qualifications.length) missing.push(`${tag}_qualifications`);
      if (!d.registrationCouncil) missing.push(`${tag}_council`);
      if (!d.registrationNumber) missing.push(`${tag}_reg_number`);
    });
  }

  const hasPhoto = Boolean(
    String(row.hero_photo || '').trim() ||
      String(row.clinic_photo || '').trim() ||
      String(row.doctor_photo || '').trim()
  );
  if (hasPhoto && !toBool(row.photo_consent)) {
    missing.push('photo_consent (required when any photo column is filled)');
  }

  if (missing.length) {
    throw new Error(
      `Row "${row.slug || row.clinic_name || '(unnamed)'}" is missing required field(s): ${missing.join(', ')}`
    );
  }

  const slug = String(row.slug)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const feeList = [
    { service: 'Consultation', fee: row.consultation_fee, note: row.consultation_fee_note || '' },
    { service: 'Follow-up', fee: row.follow_up_fee, note: row.follow_up_fee_note || '' },
  ];
  for (const extra of splitList(row.extra_fees)) {
    const [service, fee, note] = extra.split('~').map((s) => (s || '').trim());
    if (service && fee) feeList.push({ service, fee, note: note || '' });
  }

  const fac = (flagKey, noteKey) => ({
    available: toBool(row[flagKey]),
    note: String(row[noteKey] || '').trim(),
  });

  const customServices = parseServices(row.services);

  return {
    slug,
    config: {
      template: 'doctor',
      theme: row.theme === 'dental_pine' ? 'dental_pine' : 'editorial',
      establishmentType: row.establishment_type || 'clinic',
      regulator: row.regulator || 'NMC_SMC',
      specialtyPreset: row.specialty_preset || 'general_physician',
      DEMO_MODE: false,
      SHOW_DEMO_RIBBON: false,
      SHOW_DOCTOR_PHOTO: Boolean(String(row.doctor_photo || '').trim() && toBool(row.photo_consent)),
      SITE_URL: row.site_url || '',
      contentUpdatedOn: row.content_updated_on,
      AREA: row.area || row.city || '',
      DISTRICT: row.district || '',
      CITY: row.city || '',
      STATE: row.state || 'Bihar',
      POSTAL_CODE: row.pin,
      doctors,
      ...(customServices.length ? { services: customServices } : {}),
      media: {
        photoConsent: toBool(row.photo_consent),
        heroPhoto: String(row.hero_photo || '').trim(),
        clinicPhoto: String(row.clinic_photo || '').trim(),
        doctorPhoto: String(row.doctor_photo || '').trim(),
      },
      clinic: {
        name: row.clinic_name,
        nameHi: row.clinic_name_hi || row.clinic_name,
        address: row.address,
        addressHi: row.address_hi || row.address,
        landmark: row.landmark || '',
        landmarkHi: row.landmark_hi || row.landmark || '',
        directionsEn: row.directions_en || '',
        directionsHi: row.directions_hi || row.directions_en || '',
        pin: row.pin,
        country: 'IN',
        phone: row.reception_phone,
        phoneDisplay: row.reception_phone,
        whatsapp: row.whatsapp_phone || row.reception_phone,
        email: row.grievance_contact,
        contacts: {
          reception: { label: 'Reception', number: row.reception_phone },
          whatsapp: { label: 'WhatsApp', number: row.whatsapp_phone || '' },
          emergency: { label: 'Emergency', number: row.emergency_phone || '' },
          ambulance: { label: 'Ambulance', number: row.ambulance_number || '' },
        },
        ambulance: {
          available: toBool(row.ambulance_available),
          number: row.ambulance_number || '',
          provider: row.ambulance_provider || '',
          note: row.ambulance_note || '',
        },
        geo: { lat: null, lng: null },
        parking: row.facility_parking_note || '',
        accessibility: row.facility_ground_floor_note || row.facility_wheelchair_note || '',
      },
      facilities: {
        lab: fac('facility_lab', 'facility_lab_note'),
        xray: fac('facility_xray', 'facility_xray_note'),
        usg: fac('facility_usg', 'facility_usg_note'),
        pharmacy: fac('facility_pharmacy', 'facility_pharmacy_note'),
        beds: fac('facility_beds', 'facility_beds_note'),
        icu: fac('facility_icu', 'facility_icu_note'),
        ambulance: fac('ambulance_available', 'ambulance_note'),
        parking: fac('facility_parking', 'facility_parking_note'),
        wheelchairAccess: fac('facility_wheelchair', 'facility_wheelchair_note'),
        groundFloorAccess: fac('facility_ground_floor', 'facility_ground_floor_note'),
        femaleDoctorAvailable: fac('facility_female_doctor', 'facility_female_doctor_note'),
      },
      schedule: parseScheduleFromRow(row),
      closedDays: splitList(row.closed_days || 'Sunday'),
      holidays: splitList(row.holidays),
      timeZone: 'Asia/Kolkata',
      feesLastUpdated: row.fees_last_updated,
      feeList,
      fees: {
        consultation: row.consultation_fee,
        followUp: row.follow_up_fee,
        payments: splitList(row.payment_modes || 'Cash; UPI'),
        cancellation: row.cancellation_note || 'Call reception ahead to reschedule.',
      },
      acceptedSchemes: parseAcceptedSchemes(row.accepted_schemes),
      beforeYouCome: {
        fastingInstructions: parseFasting(row.fasting_instructions),
        firstVisitNote: row.first_visit_note || '',
        followUpNote: row.follow_up_note || '',
      },
      registerUrl: row.register_url || 'https://www.nmc.org.in/information-desk/indian-medical-register/',
      emergency: {
        isEmergencyService: toBool(row.emergency_service_available),
        hours: row.emergency_hours,
        availableServices: row.emergency_available_services,
        nearestHospital: row.emergency_nearest_hospital,
        ambulanceNote: row.ambulance_note || 'Call 112 for emergency assistance.',
      },
      privacy: {
        retentionMonths: Number(row.retention_months || 12),
        grievanceContact: row.grievance_contact,
        policyVersion: row.policy_version || '2026-12-v1',
      },
      tracking: { provider: 'none', host: '', siteId: '' },
      leadDelivery: {
        email: true,
        emailProvider: row.email_provider || 'resend',
        googleSheet: toBool(row.enable_google_sheet),
        telegram: toBool(row.enable_telegram),
        whatsappCloud: false,
      },
      approval: {
        approvedBy: row.approved_by,
        approvedOn: row.approved_on,
        version: row.approval_version,
        ...(row.experience_verified_by ? { experienceVerifiedBy: row.experience_verified_by } : {}),
      },
      agency: {
        name: row.agency_name || 'Your Agency',
        email: row.agency_email || row.grievance_contact,
      },
    },
  };
}

function main() {
  const args = process.argv.slice(2);
  const getArg = (p) => {
    const hit = args.find((a) => a.startsWith(`${p}=`));
    return hit ? hit.slice(p.length + 1) : '';
  };

  const csvPath = getArg('--csv');
  const onlySlug = getArg('--slug');
  const outDir = path.resolve(getArg('--out-dir') || path.join(process.cwd(), 'clients'));

  if (!csvPath || !fs.existsSync(csvPath)) {
    console.error('Usage: node scripts/onboarding-to-config.mjs --csv=<path.csv> [--slug=<slug>] [--out-dir=clients]');
    process.exit(1);
  }

  const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  if (!rows.length) {
    console.error('[onboarding-to-config] ERROR: CSV has no data rows.');
    process.exit(1);
  }

  const selected = onlySlug ? rows.filter((r) => String(r.slug || '').trim() === onlySlug) : rows;
  if (!selected.length) {
    console.error(`[onboarding-to-config] ERROR: No row found for slug="${onlySlug}".`);
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  for (const row of selected) {
    const { slug, config } = rowToDoctorConfig(row);
    const outPath = path.join(outDir, `${slug}.json`);
    fs.writeFileSync(outPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
    console.log(`[onboarding-to-config] Wrote ${outPath}`);
  }
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  main();
}
